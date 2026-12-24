package com.cloudnative.changerequest;

import com.cloudnative.changerequest.dto.ChangeRequestCreateRequest;
import com.cloudnative.changerequest.dto.ChangeRequestDetailResponse;
import com.cloudnative.changerequest.dto.ChangeRequestDiffResponse;
import com.cloudnative.changerequest.dto.ChangeRequestSummaryResponse;
import com.cloudnative.changerequest.dto.CommentResponse;
import com.cloudnative.configuration.Configuration;
import com.cloudnative.configuration.ConfigurationContentParser;
import com.cloudnative.configuration.ConfigurationRepository;
import com.cloudnative.configuration.ConfigurationService;
import com.cloudnative.configuration.dto.TemplateUpdateRequest;
import com.cloudnative.identity.role.Project;
import com.cloudnative.identity.role.ProjectRepository;
import com.cloudnative.identity.role.Scope;
import com.cloudnative.identity.role.ScopeRepository;
import com.cloudnative.identity.role.UserRole;
import com.cloudnative.identity.role.UserRoleAssignmentRepository;
import com.cloudnative.identity.user.UserAccount;
import com.cloudnative.identity.user.UserAccountRepository;
import com.cloudnative.project.OverrideService;
import com.cloudnative.versioning.ChangeSession;
import com.cloudnative.versioning.ChangeSessionType;
import com.cloudnative.versioning.VersionHistoryService;
import com.cloudnative.versioning.dto.SessionDetailResponse;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

import static org.springframework.http.HttpStatus.BAD_REQUEST;
import static org.springframework.http.HttpStatus.FORBIDDEN;
import static org.springframework.http.HttpStatus.NOT_FOUND;

@Service
public class ChangeRequestService {
    private final ChangeRequestRepository changeRequestRepository;
    private final ChangeRequestCommentRepository commentRepository;
    private final VersionHistoryService versionHistoryService;
    private final OverrideService overrideService;
    private final ConfigurationService configurationService;
    private final ConfigurationRepository configurationRepository;
    private final ConfigurationContentParser configurationContentParser;
    private final UserAccountRepository userAccountRepository;
    private final UserRoleAssignmentRepository userRoleAssignmentRepository;
    private final ScopeRepository scopeRepository;
    private final ProjectRepository projectRepository;
    private final ObjectMapper objectMapper;

    public ChangeRequestService(
            ChangeRequestRepository changeRequestRepository,
            ChangeRequestCommentRepository commentRepository,
            VersionHistoryService versionHistoryService,
            OverrideService overrideService,
            ConfigurationService configurationService,
            ConfigurationRepository configurationRepository,
            ConfigurationContentParser configurationContentParser,
            UserAccountRepository userAccountRepository,
            UserRoleAssignmentRepository userRoleAssignmentRepository,
            ScopeRepository scopeRepository,
            ProjectRepository projectRepository,
            ObjectMapper objectMapper
    ) {
        this.changeRequestRepository = changeRequestRepository;
        this.commentRepository = commentRepository;
        this.versionHistoryService = versionHistoryService;
        this.overrideService = overrideService;
        this.configurationService = configurationService;
        this.configurationRepository = configurationRepository;
        this.configurationContentParser = configurationContentParser;
        this.userAccountRepository = userAccountRepository;
        this.userRoleAssignmentRepository = userRoleAssignmentRepository;
        this.scopeRepository = scopeRepository;
        this.projectRepository = projectRepository;
        this.objectMapper = objectMapper;
    }

    @Transactional
    public ChangeRequestDetailResponse open(ChangeRequestCreateRequest request, UUID requesterId) {
        JsonNode payload = validateAndBuildPayload(request);

        ChangeRequest changeRequest = changeRequestRepository.save(new ChangeRequest(
                request.targetKind(),
                request.targetKind() == ChangeRequestTargetKind.override ? request.projectId() : null,
                request.targetKind() == ChangeRequestTargetKind.override ? request.scopeId() : null,
                request.targetKind() == ChangeRequestTargetKind.template ? request.configurationId() : null,
                requesterId,
                request.title(),
                request.reason(),
                payload
        ));

        commentRepository.save(new ChangeRequestComment(
                changeRequest.getId(), requesterId, ChangeRequestCommentType.opened, null));

        return detail(changeRequest.getId());
    }

    @Transactional(readOnly = true)
    public List<ChangeRequestSummaryResponse> list() {
        List<ChangeRequest> requests = changeRequestRepository.findAllByOrderByCreatedAtDesc();
        Map<UUID, String> userNames = resolveUserNames(requests.stream()
                .map(ChangeRequest::getRequesterId)
                .collect(Collectors.toSet()));

        return requests.stream()
                .map(request -> new ChangeRequestSummaryResponse(
                        request.getId(),
                        request.getTargetKind(),
                        request.getStatus(),
                        request.getTitle(),
                        request.getRequesterId(),
                        userNames.get(request.getRequesterId()),
                        request.getCreatedAt(),
                        targetLabel(request),
                        proposedChangeCount(request)
                ))
                .toList();
    }

    @Transactional(readOnly = true)
    public UUID findProjectId(UUID id) {
        return require(id).getProjectId();
    }

    @Transactional(readOnly = true)
    public UUID findScopeId(UUID id) {
        return require(id).getScopeId();
    }

    @Transactional(readOnly = true)
    public ChangeRequestDetailResponse detail(UUID id) {
        ChangeRequest request = require(id);

        Map<UUID, String> userNames = resolveUserNames(commentAuthorIds(request));

        List<CommentResponse> comments = commentRepository
                .findByChangeRequestIdOrderByCreatedAtAsc(id).stream()
                .map(comment -> new CommentResponse(
                        comment.getId(),
                        comment.getEventType(),
                        comment.getBody(),
                        comment.getAuthorId(),
                        userNames.get(comment.getAuthorId()),
                        comment.getCreatedAt()))
                .toList();

        return new ChangeRequestDetailResponse(
                request.getId(),
                request.getTargetKind(),
                request.getStatus(),
                request.getTitle(),
                request.getReason(),
                templateAction(request),
                request.getRequesterId(),
                userNames.get(request.getRequesterId()),
                request.getApproverId(),
                userNames.get(request.getApproverId()),
                request.getCreatedAt(),
                request.getReviewedAt(),
                targetLabel(request),
                request.getSessionId(),
                computeDiff(request),
                comments
        );
    }

    @Transactional
    public ChangeRequestDetailResponse approve(UUID id, UUID approverId, String notes) {
        ChangeRequest request = requireForUpdate(id);
        requirePending(request);
        requireReviewer(request, approverId);
        verifyBaseline(request);

        ChangeSession session = versionHistoryService.createSession(
                ChangeSessionType.cr,
                request.getRequesterId(),
                request.getId(),
                request.getTitle(),
                request.getReason()
        );

        if (request.getTargetKind() == ChangeRequestTargetKind.override) {
            applyOverride(request, session.getId());
        } else {
            applyTemplate(request, session.getId());
        }

        request.approve(approverId, session.getId());
        commentRepository.save(new ChangeRequestComment(
                id, approverId, ChangeRequestCommentType.approved, blankToNull(notes)));

        return detail(id);
    }

    @Transactional
    public ChangeRequestDetailResponse reject(UUID id, UUID approverId, String notes) {
        ChangeRequest request = requireForUpdate(id);
        requirePending(request);
        requireReviewer(request, approverId);

        request.reject(approverId);
        commentRepository.save(new ChangeRequestComment(
                id, approverId, ChangeRequestCommentType.rejected, blankToNull(notes)));

        return detail(id);
    }

    @Transactional
    public ChangeRequestDetailResponse comment(UUID id, UUID authorId, String body) {
        require(id);
        commentRepository.save(new ChangeRequestComment(
                id, authorId, ChangeRequestCommentType.comment, body));
        return detail(id);
    }

    // --- apply -------------------------------------------------------------

    private void applyOverride(ChangeRequest request, UUID sessionId) {
        for (ChangeRequestCreateRequest.OverrideItem item : overrideItems(request)) {
            overrideService.applyChange(
                    sessionId,
                    request.getProjectId(),
                    request.getScopeId(),
                    item.templateId(),
                    item.configKey(),
                    item.value(),
                    item.deleted(),
                    request.getRequesterId()
            );
        }
    }

    private void applyTemplate(ChangeRequest request, UUID sessionId) {
        if ("delete".equals(templateAction(request))) {
            configurationService.applyTemplateDelete(
                    request.getConfigurationId(), request.getRequesterId(), sessionId);
            return;
        }

        ChangeRequestCreateRequest.TemplatePayload payload = templatePayload(request);
        configurationService.applyTemplateUpdate(
                request.getConfigurationId(),
                new TemplateUpdateRequest(
                        payload.name(),
                        payload.format(),
                        payload.rawContent(),
                        payload.templateTypeId(),
                        payload.status()),
                request.getRequesterId(),
                sessionId
        );
    }

    // --- diff --------------------------------------------------------------

    private List<ChangeRequestDiffResponse> computeDiff(ChangeRequest request) {
        if (request.getStatus() == ChangeRequestStatus.approved && request.getSessionId() != null) {
            return appliedDiff(request.getSessionId());
        }
        return previewDiff(request);
    }

    private List<ChangeRequestDiffResponse> appliedDiff(UUID sessionId) {
        SessionDetailResponse session = versionHistoryService.getSessionDetail(sessionId);
        return session.changes().stream()
                .map(change -> new ChangeRequestDiffResponse(
                        change.key(),
                        formatJson(change.before()),
                        formatJson(change.after()),
                        change.beforeDeleted(),
                        change.afterDeleted()))
                .toList();
    }

    private List<ChangeRequestDiffResponse> previewDiff(ChangeRequest request) {
        if (request.getTargetKind() == ChangeRequestTargetKind.override) {
            List<ChangeRequestDiffResponse> diffs = new ArrayList<>();
            for (ChangeRequestCreateRequest.OverrideItem item : overrideItems(request)) {
                OverrideService.OverrideState before = overrideService.currentState(
                        request.getProjectId(), request.getScopeId(), item.templateId(), item.configKey());
                diffs.add(new ChangeRequestDiffResponse(
                        item.configKey(),
                        formatJson(before.value()),
                        item.deleted() ? null : formatJson(item.value()),
                        before.deleted(),
                        item.deleted()));
            }
            return diffs;
        }

        String action = templateAction(request);
        if ("create".equals(action)) {
            ChangeRequestCreateRequest.TemplatePayload payload = templatePayload(request);
            JsonNode after = configurationContentParser.parse(payload.format(), payload.rawContent());
            return versionHistoryService.diffTemplateKeys(objectMapper.createObjectNode(), after).stream()
                    .map(change -> new ChangeRequestDiffResponse(
                            change.key(), null, formatJson(change.after()), false, false))
                    .toList();
        }

        Configuration template = configurationRepository.findById(request.getConfigurationId())
                .orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Template not found"));
        JsonNode before = template.getParsedContent();
        JsonNode after;
        if ("delete".equals(action)) {
            after = objectMapper.createObjectNode();
        } else {
            ChangeRequestCreateRequest.TemplatePayload payload = templatePayload(request);
            after = configurationContentParser.parse(payload.format(), payload.rawContent());
        }
        return versionHistoryService.diffTemplateKeys(before, after).stream()
                .map(change -> new ChangeRequestDiffResponse(
                        change.key(),
                        formatJson(change.before()),
                        formatJson(change.after()),
                        false,
                        false))
                .toList();
    }

    private int proposedChangeCount(ChangeRequest request) {
        if (request.getStatus() == ChangeRequestStatus.approved && request.getSessionId() != null) {
            return appliedDiff(request.getSessionId()).size();
        }
        if (request.getTargetKind() == ChangeRequestTargetKind.override) {
            return overrideItems(request).size();
        }
        return previewDiff(request).size();
    }

    // --- payload (de)serialisation ----------------------------------------

    private JsonNode validateAndBuildPayload(ChangeRequestCreateRequest request) {
        if (request.targetKind() == ChangeRequestTargetKind.override) {
            if (request.projectId() == null || request.scopeId() == null) {
                throw new ResponseStatusException(BAD_REQUEST, "projectId and scopeId are required");
            }
            if (request.items() == null || request.items().isEmpty()) {
                throw new ResponseStatusException(BAD_REQUEST, "At least one override item is required");
            }
            overrideService.validateScope(request.projectId(), request.scopeId());

            ObjectNode payload = objectMapper.createObjectNode();
            ArrayNode items = payload.putArray("items");
            for (ChangeRequestCreateRequest.OverrideItem item : request.items()) {
                if (item.templateId() == null) {
                    throw new ResponseStatusException(BAD_REQUEST, "Override item templateId is required");
                }
                if (item.configKey() == null || item.configKey().isBlank()) {
                    throw new ResponseStatusException(BAD_REQUEST, "Override item configKey is required");
                }
                items.add(objectMapper.valueToTree(item));
            }
            payload.set("baseOverrides", overrideBaseline(request.projectId(), request.scopeId(), request.items()));
            return payload;
        }

        if (request.configurationId() == null) {
            throw new ResponseStatusException(BAD_REQUEST, "configurationId is required");
        }
        Configuration baseTemplate = configurationService.findTemplateById(request.configurationId());
        if (request.baseVersion() != null && !request.baseVersion().equals(baseTemplate.getVersion())) {
            throw new ResponseStatusException(org.springframework.http.HttpStatus.CONFLICT, "Template changed; reload before submitting");
        }

        String action = request.action();
        if (!"update".equals(action) && !"delete".equals(action)) {
            throw new ResponseStatusException(BAD_REQUEST, "action must be 'update' or 'delete'");
        }

        ObjectNode payload = objectMapper.createObjectNode();
        payload.put("baseVersion", baseTemplate.getVersion());
        payload.put("action", action);
        if ("update".equals(action)) {
            ChangeRequestCreateRequest.TemplatePayload template = request.templatePayload();
            if (template == null || template.rawContent() == null || template.rawContent().isBlank()) {
                throw new ResponseStatusException(BAD_REQUEST, "templatePayload with rawContent is required");
            }
            JsonNode parsed = configurationContentParser.parse(template.format(), template.rawContent());
            configurationContentParser.preserveSecrets(parsed, baseTemplate.getParsedContent());
            payload.set("template", objectMapper.valueToTree(template));
        }
        return payload;
    }

    private List<ChangeRequestCreateRequest.OverrideItem> overrideItems(ChangeRequest request) {
        JsonNode items = request.getProposedPayload() == null
                ? null : request.getProposedPayload().get("items");
        if (items == null || !items.isArray()) {
            return List.of();
        }
        List<ChangeRequestCreateRequest.OverrideItem> result = new ArrayList<>();
        for (JsonNode node : items) {
            result.add(objectMapper.convertValue(node, ChangeRequestCreateRequest.OverrideItem.class));
        }
        return result;
    }

    private ChangeRequestCreateRequest.TemplatePayload templatePayload(ChangeRequest request) {
        JsonNode template = request.getProposedPayload() == null
                ? null : request.getProposedPayload().get("template");
        if (template == null) {
            throw new ResponseStatusException(BAD_REQUEST, "Change request has no template payload");
        }
        return objectMapper.convertValue(template, ChangeRequestCreateRequest.TemplatePayload.class);
    }

    private String templateAction(ChangeRequest request) {
        if (request.getTargetKind() != ChangeRequestTargetKind.template) {
            return null;
        }
        JsonNode action = request.getProposedPayload() == null
                ? null : request.getProposedPayload().get("action");
        return action == null ? "update" : action.asText();
    }

    // --- helpers -----------------------------------------------------------

    private ChangeRequest require(UUID id) {
        return changeRequestRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Change request not found"));
    }

    private void requirePending(ChangeRequest request) {
        if (request.getStatus() != ChangeRequestStatus.pending) {
            throw new ResponseStatusException(BAD_REQUEST, "Change request is already " + request.getStatus());
        }
    }

    private ChangeRequest requireForUpdate(UUID id) {
        return changeRequestRepository.findLockedById(id)
                .orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Change request not found"));
    }

    private void verifyBaseline(ChangeRequest request) {
        JsonNode payload = request.getProposedPayload();
        boolean matches;
        if (request.getTargetKind() == ChangeRequestTargetKind.template) {
            Configuration current = configurationRepository.findLockedById(request.getConfigurationId())
                    .orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Template not found"));
            matches = payload.has("baseVersion") && payload.get("baseVersion").asInt() == current.getVersion();
        } else {
            scopeRepository.findLockedById(request.getScopeId())
                    .orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Scope not found"));
            matches = payload.has("baseOverrides") && payload.get("baseOverrides").equals(
                    overrideBaseline(request.getProjectId(), request.getScopeId(), overrideItems(request)));
        }
        if (!matches) throw new ResponseStatusException(org.springframework.http.HttpStatus.CONFLICT,
                "Configuration changed since this request was opened; review the latest data and open a new request");
    }

    private JsonNode overrideBaseline(UUID projectId, UUID scopeId, List<ChangeRequestCreateRequest.OverrideItem> items) {
        ArrayNode result = objectMapper.createArrayNode();
        for (var item : items) result.add(objectMapper.valueToTree(
                overrideService.currentState(projectId, scopeId, item.templateId(), item.configKey())));
        return result;
    }

    private void requireReviewer(ChangeRequest request, UUID reviewerId) {
        boolean isAdmin = userRoleAssignmentRepository.existsByUserIdAndRole(reviewerId, UserRole.admin);
        boolean isApprover = userRoleAssignmentRepository.existsByUserIdAndRole(reviewerId, UserRole.approver);
        if (!isAdmin && !isApprover) {
            throw new ResponseStatusException(FORBIDDEN, "Approver or admin role is required to review");
        }
        // Admins may review their own change requests; approvers may not.
        if (!isAdmin && request.getRequesterId().equals(reviewerId)) {
            throw new ResponseStatusException(BAD_REQUEST, "You cannot review your own change request");
        }
    }

    private String targetLabel(ChangeRequest request) {
        if (request.getTargetKind() == ChangeRequestTargetKind.template) {
            return configurationRepository.findById(request.getConfigurationId())
                    .map(template -> "Template: " + template.getName())
                    .orElse("Template (removed)");
        }

        Scope scope = scopeRepository.findById(request.getScopeId()).orElse(null);
        String projectName = projectRepository.findById(request.getProjectId())
                .map(Project::getProjectName)
                .orElse("Unknown project");
        if (scope == null || (scope.getSite() == null && scope.getEnvironment() == null)) {
            return projectName;
        }
        String site = scope.getSite() == null ? "any site" : scope.getSite().getSiteName();
        String env = scope.getEnvironment() == null ? "any env" : scope.getEnvironment().getEnvName();
        return projectName + " / " + site + " / " + env;
    }

    private Set<UUID> commentAuthorIds(ChangeRequest request) {
        Set<UUID> ids = commentRepository.findByChangeRequestIdOrderByCreatedAtAsc(request.getId())
                .stream()
                .map(ChangeRequestComment::getAuthorId)
                .filter(Objects::nonNull)
                .collect(Collectors.toCollection(java.util.HashSet::new));
        ids.add(request.getRequesterId());
        if (request.getApproverId() != null) {
            ids.add(request.getApproverId());
        }
        return ids;
    }

    private Map<UUID, String> resolveUserNames(Set<UUID> userIds) {
        Set<UUID> ids = userIds.stream().filter(Objects::nonNull).collect(Collectors.toSet());
        if (ids.isEmpty()) {
            return Map.of();
        }
        return userAccountRepository.findAllById(ids).stream()
                .collect(Collectors.toMap(UserAccount::getId, UserAccount::getUsername));
    }

    private String formatJson(JsonNode node) {
        if (node == null || node.isNull()) {
            return null;
        }
        return node.isValueNode() ? node.asText() : node.toString();
    }

    private String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value;
    }
}
