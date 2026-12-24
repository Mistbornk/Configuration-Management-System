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
import com.cloudnative.project.ProjectCompositionService;
import com.cloudnative.versioning.ChangeSession;
import com.cloudnative.versioning.ChangeSessionType;
import com.cloudnative.versioning.RestoreTarget;
import com.cloudnative.versioning.VersionHistoryService;
import com.cloudnative.versioning.dto.SessionChangeResponse;
import com.cloudnative.versioning.dto.SessionDetailResponse;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.TreeMap;
import java.util.TreeSet;
import java.util.UUID;
import java.util.stream.Collectors;

import static org.springframework.http.HttpStatus.BAD_REQUEST;
import static org.springframework.http.HttpStatus.CONFLICT;
import static org.springframework.http.HttpStatus.FORBIDDEN;
import static org.springframework.http.HttpStatus.NOT_FOUND;

@Service
public class ChangeRequestService {
    private static final String SELECTIONS = "templateSelections";
    private static final String BASE_SELECTIONS = "baseTemplateSelections";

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
    private final ProjectCompositionService projectCompositionService;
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
            ProjectCompositionService projectCompositionService,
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
        this.projectCompositionService = projectCompositionService;
        this.objectMapper = objectMapper;
    }

    /**
     * What a proposal would change. Taken from the stored data for restores, never from ids in the request,
     * because access is granted on the result.
     */
    @Transactional(readOnly = true)
    public Subject resolveSubject(ChangeRequestCreateRequest request) {
        return switch (request.targetKind()) {
            case override -> new Subject(request.projectId(), request.scopeId(), null);
            case template -> new Subject(null, null, request.configurationId());
            case selection -> new Subject(request.projectId(), null, null);
            case restore -> {
                if (request.sourceSessionId() == null) {
                    throw new ResponseStatusException(BAD_REQUEST, "sourceSessionId is required");
                }
                var subject = versionHistoryService.restoreSubject(request.sourceSessionId());
                yield new Subject(subject.projectId(), subject.scopeId(), subject.templateId());
            }
        };
    }

    public record Subject(UUID projectId, UUID scopeId, UUID configurationId) {
    }

    @Transactional
    public ChangeRequestDetailResponse open(ChangeRequestCreateRequest request, UUID requesterId) {
        Subject subject = resolveSubject(request);
        JsonNode payload = validateAndBuildPayload(request);

        ChangeRequest changeRequest = changeRequestRepository.save(new ChangeRequest(
                request.targetKind(),
                subject.projectId(),
                subject.scopeId(),
                subject.configurationId(),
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

        request.approve(approverId, apply(request));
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

    /** Returns the version history session that records the change, if the kind of change has one. */
    private UUID apply(ChangeRequest request) {
        return switch (request.getTargetKind()) {
            case override -> {
                UUID sessionId = createSession(request);
                applyOverride(request, sessionId);
                yield sessionId;
            }
            case template -> {
                UUID sessionId = createSession(request);
                applyTemplate(request, sessionId);
                yield sessionId;
            }
            case restore -> applyRestore(request);
            case selection -> {
                // Version history covers values; the request itself records who changed the selection.
                projectCompositionService.applyDefaultTemplates(
                        request.getProjectId(), templateIds(request, SELECTIONS));
                yield null;
            }
        };
    }

    private UUID createSession(ChangeRequest request) {
        ChangeSession session = versionHistoryService.createSession(
                ChangeSessionType.cr,
                request.getRequesterId(),
                request.getId(),
                request.getTitle(),
                request.getReason()
        );
        return session.getId();
    }

    private UUID applyRestore(ChangeRequest request) {
        var result = versionHistoryService.restoreSessionState(
                sourceSessionId(request), restoreTarget(request),
                request.getRequesterId(), request.getId(), request.getReason());
        if (!result.changed()) {
            throw new ResponseStatusException(CONFLICT, result.message());
        }
        return result.newSessionId();
    }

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
        return toDiffs(session.changes());
    }

    private List<ChangeRequestDiffResponse> toDiffs(List<SessionChangeResponse> changes) {
        return changes.stream()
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
        if (request.getTargetKind() == ChangeRequestTargetKind.restore) {
            return toDiffs(versionHistoryService.previewRestore(
                    sourceSessionId(request), restoreTarget(request)).changes());
        }
        if (request.getTargetKind() == ChangeRequestTargetKind.selection) {
            return selectionDiff(templateIds(request, BASE_SELECTIONS), templateIds(request, SELECTIONS));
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
            after = restoreSecretsForPreview(
                    configurationContentParser.parse(payload.format(), payload.rawContent()), before);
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

    /**
     * Fills masked values in as approval does, so untouched secrets are not listed as changes. The template
     * may have moved on since the request was opened; the request must stay readable, so keep the masks then.
     */
    private JsonNode restoreSecretsForPreview(JsonNode proposed, JsonNode current) {
        try {
            return configurationContentParser.preserveSecrets(proposed.deepCopy(), current);
        } catch (ResponseStatusException staleRequest) {
            return proposed;
        }
    }

    private List<ChangeRequestDiffResponse> selectionDiff(List<UUID> before, List<UUID> after) {
        Set<UUID> ids = new HashSet<>(before);
        ids.addAll(after);
        Map<UUID, Configuration> templates = configurationRepository.findAllById(ids).stream()
                .collect(Collectors.toMap(Configuration::getId, template -> template));
        Map<String, String> beforeByType = templateNamesByType(before, templates);
        Map<String, String> afterByType = templateNamesByType(after, templates);

        Set<String> types = new TreeSet<>(beforeByType.keySet());
        types.addAll(afterByType.keySet());
        return types.stream()
                .filter(type -> !Objects.equals(beforeByType.get(type), afterByType.get(type)))
                .map(type -> new ChangeRequestDiffResponse(
                        type, beforeByType.get(type), afterByType.get(type), false, false))
                .toList();
    }

    private Map<String, String> templateNamesByType(List<UUID> ids, Map<UUID, Configuration> templates) {
        return ids.stream().map(templates::get).filter(Objects::nonNull).collect(Collectors.toMap(
                template -> template.getTemplateType() == null ? "Untyped" : template.getTemplateType().getName(),
                Configuration::getName, (first, second) -> first + ", " + second, TreeMap::new));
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
                if (!item.deleted() && ConfigurationContentParser.containsMask(item.value())) {
                    throw new ResponseStatusException(BAD_REQUEST,
                            "Enter a new value for " + item.configKey() + "; a masked placeholder cannot be saved");
                }
                configurationService.findTemplateById(item.templateId());
                items.add(objectMapper.valueToTree(item));
            }
            payload.set("baseOverrides", overrideBaseline(request.projectId(), request.scopeId(), request.items()));
            return payload;
        }

        if (request.targetKind() == ChangeRequestTargetKind.restore) {
            return restorePayload(request);
        }
        if (request.targetKind() == ChangeRequestTargetKind.selection) {
            return selectionPayload(request);
        }

        if (request.configurationId() == null) {
            throw new ResponseStatusException(BAD_REQUEST, "configurationId is required");
        }
        Configuration baseTemplate = configurationService.findTemplateById(request.configurationId());
        if (request.baseVersion() != null && !request.baseVersion().equals(baseTemplate.getVersion())) {
            throw new ResponseStatusException(CONFLICT, "Template changed; reload before submitting");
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

    private JsonNode restorePayload(ChangeRequestCreateRequest request) {
        if (request.restoreTarget() == null) {
            throw new ResponseStatusException(BAD_REQUEST, "restoreTarget must be 'before' or 'after'");
        }
        var preview = versionHistoryService.previewRestore(request.sourceSessionId(), request.restoreTarget());
        if (!preview.changed()) {
            throw new ResponseStatusException(BAD_REQUEST, "The current values already match the selected version");
        }
        ObjectNode payload = objectMapper.createObjectNode();
        payload.put("sourceSessionId", request.sourceSessionId().toString());
        payload.put("restoreTarget", request.restoreTarget().name());
        payload.set("baseline", preview.baseline());
        return payload;
    }

    private JsonNode selectionPayload(ChangeRequestCreateRequest request) {
        if (request.projectId() == null || request.templateSelections() == null) {
            throw new ResponseStatusException(BAD_REQUEST, "projectId and templateSelections are required");
        }
        List<UUID> current = projectCompositionService.findDefaultTemplateIds(request.projectId());
        if (request.baseTemplateSelections() != null
                && !Set.copyOf(request.baseTemplateSelections()).equals(Set.copyOf(current))) {
            throw new ResponseStatusException(CONFLICT, "Project templates changed; reload before submitting");
        }
        projectCompositionService.validateTemplateSelections(request.templateSelections());
        if (Set.copyOf(request.templateSelections()).equals(Set.copyOf(current))) {
            throw new ResponseStatusException(BAD_REQUEST, "The project already uses these templates");
        }
        ObjectNode payload = objectMapper.createObjectNode();
        payload.set(BASE_SELECTIONS, objectMapper.valueToTree(current));
        payload.set(SELECTIONS, objectMapper.valueToTree(request.templateSelections()));
        return payload;
    }

    private UUID sourceSessionId(ChangeRequest request) {
        return UUID.fromString(request.getProposedPayload().get("sourceSessionId").asText());
    }

    private RestoreTarget restoreTarget(ChangeRequest request) {
        return RestoreTarget.valueOf(request.getProposedPayload().get("restoreTarget").asText());
    }

    private List<UUID> templateIds(ChangeRequest request, String field) {
        List<UUID> ids = new ArrayList<>();
        request.getProposedPayload().get(field).forEach(id -> ids.add(UUID.fromString(id.asText())));
        return ids;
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
        if (request.getTargetKind() == ChangeRequestTargetKind.restore) {
            matches = payload.get("baseline").equals(versionHistoryService.previewRestoreForUpdate(
                    sourceSessionId(request), restoreTarget(request)).baseline());
        } else if (request.getTargetKind() == ChangeRequestTargetKind.selection) {
            matches = Set.copyOf(templateIds(request, BASE_SELECTIONS)).equals(Set.copyOf(
                    projectCompositionService.findDefaultTemplateIdsForUpdate(request.getProjectId())));
        } else if (request.getTargetKind() == ChangeRequestTargetKind.template) {
            Configuration current = configurationRepository.findLockedById(request.getConfigurationId())
                    .orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Template not found"));
            matches = payload.has("baseVersion") && payload.get("baseVersion").asInt() == current.getVersion();
        } else {
            scopeRepository.findLockedById(request.getScopeId())
                    .orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Scope not found"));
            matches = payload.has("baseOverrides") && payload.get("baseOverrides").equals(
                    overrideBaseline(request.getProjectId(), request.getScopeId(), overrideItems(request)));
        }
        if (!matches) throw new ResponseStatusException(CONFLICT,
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
        if (request.getConfigurationId() != null) {
            return configurationRepository.findById(request.getConfigurationId())
                    .map(template -> "Template: " + template.getName())
                    .orElse("Template (removed)");
        }

        if (request.getProjectId() == null) {
            return "Multiple projects";
        }

        Scope scope = request.getScopeId() == null
                ? null : scopeRepository.findById(request.getScopeId()).orElse(null);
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
