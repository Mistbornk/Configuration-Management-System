package com.cloudnative.versioning;

import com.cloudnative.configuration.Configuration;
import com.cloudnative.configuration.ConfigurationRepository;
import com.cloudnative.configuration.ConfigurationSnapshot;
import com.cloudnative.configuration.ConfigurationSnapshotRepository;
import com.cloudnative.identity.role.Project;
import com.cloudnative.identity.role.ProjectRepository;
import com.cloudnative.identity.role.Scope;
import com.cloudnative.identity.role.ScopeRepository;
import com.cloudnative.identity.user.UserAccount;
import com.cloudnative.identity.user.UserAccountRepository;
import com.cloudnative.versioning.dto.SessionChangeResponse;
import com.cloudnative.versioning.dto.SessionDetailResponse;
import com.cloudnative.versioning.dto.SessionSummaryResponse;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.NullNode;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.TreeSet;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

import static org.springframework.http.HttpStatus.BAD_REQUEST;
import static org.springframework.http.HttpStatus.INTERNAL_SERVER_ERROR;
import static org.springframework.http.HttpStatus.NOT_FOUND;

@Service
public class VersionHistoryService {
    private final ChangeSessionRepository changeSessionRepository;
    private final ConfigurationOverrideHistoryRepository overrideHistoryRepository;
    private final ConfigurationSnapshotRepository configurationSnapshotRepository;
    private final ConfigurationRepository configurationRepository;
    private final UserAccountRepository userAccountRepository;
    private final ScopeRepository scopeRepository;
    private final ProjectRepository projectRepository;
    private final JdbcTemplate jdbcTemplate;
    private final ObjectMapper objectMapper;

    public VersionHistoryService(
            ChangeSessionRepository changeSessionRepository,
            ConfigurationOverrideHistoryRepository overrideHistoryRepository,
            ConfigurationSnapshotRepository configurationSnapshotRepository,
            ConfigurationRepository configurationRepository,
            UserAccountRepository userAccountRepository,
            ScopeRepository scopeRepository,
            ProjectRepository projectRepository,
            JdbcTemplate jdbcTemplate,
            ObjectMapper objectMapper
    ) {
        this.changeSessionRepository = changeSessionRepository;
        this.overrideHistoryRepository = overrideHistoryRepository;
        this.configurationSnapshotRepository = configurationSnapshotRepository;
        this.configurationRepository = configurationRepository;
        this.userAccountRepository = userAccountRepository;
        this.scopeRepository = scopeRepository;
        this.projectRepository = projectRepository;
        this.jdbcTemplate = jdbcTemplate;
        this.objectMapper = objectMapper;
    }

    /**
     * Creates a change session. Call sites (CR apply, direct edit, system jobs)
     * group their override mutations or template snapshots under one session id.
     */
    @Transactional
    public ChangeSession createSession(
            ChangeSessionType type,
            UUID actorId,
            UUID crId,
            String title,
            String notes
    ) {
        return changeSessionRepository.save(new ChangeSession(type, actorId, crId, title, notes));
    }

    /**
     * Records one override mutation as an immutable history row. The override
     * write path calls this after it has written the live value.
     */
    @SuppressWarnings("java:S107")
    @Transactional
    public ConfigurationOverrideHistory recordOverrideChange(
            UUID sessionId,
            UUID projectId,
            UUID scopeId,
            UUID templateId,
            String configKey,
            JsonNode beforeValue,
            JsonNode afterValue,
            boolean beforeDeleted,
            boolean afterDeleted
    ) {
        return overrideHistoryRepository.save(new ConfigurationOverrideHistory(
                sessionId, projectId, scopeId, templateId, configKey,
                beforeValue, afterValue, beforeDeleted, afterDeleted
        ));
    }

    /**
     * Records the content of a template version as an immutable snapshot. The
     * template write path calls this with the state being replaced, before it
     * bumps the version and applies the new content.
     */
    @Transactional
    public ConfigurationSnapshot recordTemplateSnapshot(
            UUID sessionId,
            UUID configurationId,
            Integer version,
            String rawContent,
            JsonNode parsedContent,
            UUID createdBy
    ) {
        return configurationSnapshotRepository.save(new ConfigurationSnapshot(
                configurationId, version, sessionId, rawContent, parsedContent, createdBy
        ));
    }

    @Transactional(readOnly = true)
    public List<SessionSummaryResponse> listSessions() {
        List<ChangeSession> sessions = changeSessionRepository.findAllByOrderByCreatedAtDesc();
        if (sessions.isEmpty()) {
            return List.of();
        }

        List<UUID> sessionIds = sessions.stream().map(ChangeSession::getId).toList();

        Map<UUID, List<ConfigurationOverrideHistory>> historyBySession =
                overrideHistoryRepository.findBySessionIdIn(sessionIds).stream()
                        .collect(Collectors.groupingBy(ConfigurationOverrideHistory::getSessionId));
        Set<UUID> scopeIds = historyBySession.values().stream()
                .flatMap(List::stream)
                .map(ConfigurationOverrideHistory::getScopeId)
                .collect(Collectors.toSet());
        Map<UUID, ScopeLabel> scopeLabels = resolveScopeLabels(scopeIds);

        List<ConfigurationSnapshot> snapshots =
                configurationSnapshotRepository.findBySessionIdIn(sessionIds);
        Map<UUID, ConfigurationSnapshot> snapshotBySession = snapshots.stream()
                .collect(Collectors.toMap(ConfigurationSnapshot::getSessionId, Function.identity()));
        Map<UUID, List<ConfigurationSnapshot>> snapshotsByConfig = snapshots.stream()
                .collect(Collectors.groupingBy(ConfigurationSnapshot::getConfigurationId));
        Map<UUID, Configuration> configsById =
                configurationRepository.findAllById(snapshotsByConfig.keySet()).stream()
                        .collect(Collectors.toMap(Configuration::getId, Function.identity()));

        Set<UUID> actorIds = sessions.stream()
                .map(ChangeSession::getActorId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());
        Map<UUID, String> actorNames = userAccountRepository.findAllById(actorIds).stream()
                .collect(Collectors.toMap(UserAccount::getId, UserAccount::getUsername));

        return sessions.stream().map(session -> {
            int changeCount;
            List<String> scopeNames;
            boolean templateDeleted = false;

            ConfigurationSnapshot snapshot = snapshotBySession.get(session.getId());
            if (snapshot != null) {
                Configuration config = configsById.get(snapshot.getConfigurationId());
                String templateName = config == null ? "Unknown template" : config.getName();
                templateDeleted = isTemplateDeleted(snapshot, snapshotsByConfig, configsById);
                JsonNode afterContent = afterContent(snapshot, snapshotsByConfig, configsById);
                changeCount = countChangedKeys(snapshot.getParsedContent(), afterContent);
                scopeNames = List.of(templateName);
            } else {
                List<ConfigurationOverrideHistory> changes =
                        historyBySession.getOrDefault(session.getId(), List.of());
                changeCount = changes.size();
                scopeNames = changes.stream()
                        .map(change -> formatScope(scopeLabels.get(change.getScopeId())))
                        .distinct()
                        .toList();
            }

            return new SessionSummaryResponse(
                    session.getId(),
                    session.getType(),
                    session.getTitle(),
                    session.getActorId(),
                    actorNames.get(session.getActorId()),
                    session.getCrId(),
                    session.getCreatedAt(),
                    changeCount,
                    scopeNames,
                    templateDeleted
            );
        }).toList();
    }

    @Transactional(readOnly = true)
    public SessionDetailResponse getSessionDetail(UUID sessionId) {
        ChangeSession session = changeSessionRepository.findById(sessionId)
                .orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Change session not found"));

        String actorName = session.getActorId() == null ? null
                : userAccountRepository.findById(session.getActorId())
                        .map(UserAccount::getUsername)
                        .orElse(null);

        Optional<ConfigurationSnapshot> snapshot =
                configurationSnapshotRepository.findFirstBySessionId(sessionId);
        if (snapshot.isPresent()) {
            return templateSessionDetail(session, actorName, snapshot.get());
        }
        return overrideSessionDetail(session, actorName);
    }

    @Transactional(readOnly = true)
    public Set<UUID> findSessionProjectIds(UUID sessionId) {
        return overrideHistoryRepository.findBySessionId(sessionId).stream()
                .map(ConfigurationOverrideHistory::getProjectId)
                .collect(Collectors.toSet());
    }

    @Transactional(readOnly = true)
    public List<ConfigurationOverrideHistory> sessionScopes(UUID sessionId) {
        return overrideHistoryRepository.findBySessionId(sessionId);
    }

    @SuppressWarnings("java:S6809")
    @Transactional
    public UUID rollback(UUID sessionId, UUID actorId, String notes) {
        RestoreResult result = restoreSessionState(sessionId, RestoreTarget.before, actorId, notes);
        if (!result.changed()) {
            throw new ResponseStatusException(BAD_REQUEST, result.message());
        }
        return result.newSessionId();
    }

    @Transactional
    public RestoreResult restoreSessionState(
            UUID sessionId,
            RestoreTarget target,
            UUID actorId,
            String notes
    ) {
        if (target == null) {
            throw new ResponseStatusException(BAD_REQUEST, "Restore target is required");
        }

        ChangeSession original = changeSessionRepository.findById(sessionId)
                .orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Change session not found"));

        Optional<ConfigurationSnapshot> snapshot = configurationSnapshotRepository.findFirstBySessionId(sessionId);
        if (snapshot.isPresent()) {
            return restoreTemplateState(original, snapshot.get(), target, actorId, notes);
        }

        List<ConfigurationOverrideHistory> history = overrideHistoryRepository.findBySessionId(sessionId);
        if (history.isEmpty()) {
            throw new ResponseStatusException(BAD_REQUEST, "Change session has no changes to restore");
        }

        return restoreOverrideState(original, history, target, actorId, notes);
    }

    private RestoreResult restoreOverrideState(
            ChangeSession original,
            List<ConfigurationOverrideHistory> history,
            RestoreTarget target,
            UUID actorId,
            String notes
    ) {
        List<OverrideRestoreChange> changes = new ArrayList<>();

        for (ConfigurationOverrideHistory row : history) {
            OverrideState current = readCurrentOverride(
                    row.getProjectId(), row.getScopeId(), row.getTemplateConfigId(), row.getConfigKey());

            JsonNode targetValue = target == RestoreTarget.before ? row.getBeforeValue() : row.getAfterValue();
            boolean targetDeleted = target == RestoreTarget.before ? row.isBeforeDeleted() : row.isAfterDeleted();
            if (sameOverrideState(current, targetValue, targetDeleted)) {
                continue;
            }
            changes.add(new OverrideRestoreChange(row, current, targetValue, targetDeleted));
        }

        if (changes.isEmpty()) {
            return RestoreResult.noChange("Overrides already match selected " + target + " state");
        }

        String title = "Restore " + target + " values from "
                + (original.getTitle() != null ? original.getTitle() : original.getId());
        ChangeSession restoreSession = changeSessionRepository.save(
                new ChangeSession(ChangeSessionType.rollback, actorId, null, title, notes));

        for (OverrideRestoreChange change : changes) {
            ConfigurationOverrideHistory row = change.row();
            applyOverride(
                    row.getProjectId(), row.getScopeId(), row.getTemplateConfigId(), row.getConfigKey(),
                    change.targetValue(), change.targetDeleted(), actorId);
            overrideHistoryRepository.save(new ConfigurationOverrideHistory(
                    restoreSession.getId(),
                    row.getProjectId(),
                    row.getScopeId(),
                    row.getTemplateConfigId(),
                    row.getConfigKey(),
                    change.current().value(),
                    change.targetValue(),
                    change.current().deleted(),
                    change.targetDeleted()
            ));
        }

        return RestoreResult.changed(restoreSession.getId());
    }

    private RestoreResult restoreTemplateState(
            ChangeSession original,
            ConfigurationSnapshot targetSnapshot,
            RestoreTarget target,
            UUID actorId,
            String notes
    ) {
        Configuration template = configurationRepository.findById(targetSnapshot.getConfigurationId())
                .orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Template not found"));
        TemplateVersionState targetState = target == RestoreTarget.before
                ? new TemplateVersionState(
                        targetSnapshot.getVersion(),
                        targetSnapshot.getRawContent(),
                        targetSnapshot.getParsedContent())
                : templateAfterState(targetSnapshot, template);

        boolean contentChanged = !template.getRawContent().equals(targetState.rawContent())
                || !template.getParsedContent().equals(targetState.parsedContent());
        boolean deletionStateChanged = template.isDeleted() && target == RestoreTarget.before;
        if (!contentChanged && !deletionStateChanged) {
            return RestoreResult.noChange("Template already matches selected version");
        }

        String title = "Restore template " + template.getName() + " to v" + targetState.version()
                + " from " + (original.getTitle() != null ? original.getTitle() : original.getId());
        ChangeSession restoreSession = changeSessionRepository.save(
                new ChangeSession(ChangeSessionType.rollback, actorId, null, title, notes));

        configurationSnapshotRepository.save(new ConfigurationSnapshot(
                template.getId(),
                template.getVersion(),
                restoreSession.getId(),
                template.getRawContent(),
                template.getParsedContent(),
                actorId
        ));

        template.restoreTemplateContent(targetState.rawContent(), targetState.parsedContent());
        template.bumpVersion();

        return RestoreResult.changed(restoreSession.getId());
    }

    private SessionDetailResponse overrideSessionDetail(ChangeSession session, String actorName) {
        List<ConfigurationOverrideHistory> history =
                overrideHistoryRepository.findBySessionId(session.getId());
        Set<UUID> scopeIds = history.stream()
                .map(ConfigurationOverrideHistory::getScopeId)
                .collect(Collectors.toSet());
        Map<UUID, ScopeLabel> scopeLabels = resolveScopeLabels(scopeIds);

        boolean sessionStillApplied = true;
        UUID sessionSupersededBy = null;
        List<SessionChangeResponse> changes = new ArrayList<>();
        for (ConfigurationOverrideHistory row : history) {
            List<ConfigurationOverrideHistory> newer = overrideHistoryRepository
                    .findByProjectIdAndScopeIdAndTemplateConfigIdAndConfigKeyAndCreatedAtGreaterThanOrderByCreatedAtAsc(
                            row.getProjectId(),
                            row.getScopeId(),
                            row.getTemplateConfigId(),
                            row.getConfigKey(),
                            row.getCreatedAt());
            boolean stillApplied = newer.isEmpty();
            UUID supersededBy = stillApplied ? null : newer.get(0).getSessionId();
            if (!stillApplied) {
                sessionStillApplied = false;
                if (sessionSupersededBy == null) {
                    sessionSupersededBy = supersededBy;
                }
            }

            ScopeLabel label = scopeLabels.get(row.getScopeId());
            changes.add(new SessionChangeResponse(
                    row.getConfigKey(),
                    label == null ? null : label.project(),
                    label == null ? null : label.site(),
                    label == null ? null : label.env(),
                    row.getBeforeValue(),
                    row.getAfterValue(),
                    row.isBeforeDeleted(),
                    row.isAfterDeleted(),
                    stillApplied,
                    supersededBy
            ));
        }

        return new SessionDetailResponse(
                session.getId(),
                session.getType(),
                session.getTitle(),
                session.getNotes(),
                session.getActorId(),
                actorName,
                session.getCrId(),
                session.getCreatedAt(),
                sessionStillApplied,
                sessionSupersededBy,
                "override",
                null,
                null,
                null,
                changes,
                false
        );
    }

    private SessionDetailResponse templateSessionDetail(
            ChangeSession session,
            String actorName,
            ConfigurationSnapshot snapshot
    ) {
        Optional<ConfigurationSnapshot> next = configurationSnapshotRepository
                .findFirstByConfigurationIdAndVersionGreaterThanOrderByVersionAsc(
                        snapshot.getConfigurationId(), snapshot.getVersion());
        boolean stillApplied = next.isEmpty();
        UUID supersededBy = next.map(ConfigurationSnapshot::getSessionId).orElse(null);
        Optional<Configuration> template = configurationRepository.findById(snapshot.getConfigurationId());
        boolean templateDeleted = next.isEmpty()
                && template.map(Configuration::isDeleted).orElse(false);

        TemplateVersionState afterState;
        if (next.isPresent()) {
            afterState = snapshotState(next.get());
        } else if (templateDeleted) {
            Configuration deletedTemplate = template.orElseThrow();
            afterState = new TemplateVersionState(
                    deletedTemplate.getVersion(), "", objectMapper.createObjectNode());
        } else if (template.isPresent()) {
            afterState = new TemplateVersionState(
                    template.get().getVersion(),
                    template.get().getRawContent(),
                    template.get().getParsedContent());
        } else {
            afterState = snapshotState(snapshot);
        }
        String templateName = template
                .map(Configuration::getName)
                .orElse("Unknown template");

        List<SessionChangeResponse> changes = buildTemplateChanges(
                snapshot.getParsedContent(), afterState.parsedContent(), templateName, stillApplied, supersededBy);

        return new SessionDetailResponse(
                session.getId(),
                session.getType(),
                session.getTitle(),
                session.getNotes(),
                session.getActorId(),
                actorName,
                session.getCrId(),
                session.getCreatedAt(),
                stillApplied,
                supersededBy,
                "template",
                snapshot.getConfigurationId(),
                snapshot.getVersion(),
                afterState.version(),
                changes,
                templateDeleted
        );
    }

    private JsonNode afterContent(
            ConfigurationSnapshot snapshot,
            Map<UUID, List<ConfigurationSnapshot>> snapshotsByConfig,
            Map<UUID, Configuration> configsById
    ) {
        ConfigurationSnapshot next = snapshotsByConfig
                .getOrDefault(snapshot.getConfigurationId(), List.of()).stream()
                .filter(candidate -> candidate.getVersion() > snapshot.getVersion())
                .min(Comparator.comparingInt(ConfigurationSnapshot::getVersion))
                .orElse(null);
        if (next != null) {
            return next.getParsedContent();
        }
        Configuration config = configsById.get(snapshot.getConfigurationId());
        if (config == null) {
            return snapshot.getParsedContent();
        }
        if (config.isDeleted()) {
            return objectMapper.createObjectNode();
        }
        return config.getParsedContent();
    }

    private boolean isTemplateDeleted(
            ConfigurationSnapshot snapshot,
            Map<UUID, List<ConfigurationSnapshot>> snapshotsByConfig,
            Map<UUID, Configuration> configsById
    ) {
        boolean hasNewerSnapshot = snapshotsByConfig
                .getOrDefault(snapshot.getConfigurationId(), List.of()).stream()
                .anyMatch(candidate -> candidate.getVersion() > snapshot.getVersion());
        if (hasNewerSnapshot) {
            return false;
        }
        Configuration config = configsById.get(snapshot.getConfigurationId());
        return config != null && config.isDeleted();
    }

    /**
     * Flattens and diffs two template content trees. Exposed so the change
     * request workflow can preview a proposed template edit before it applies.
     */
    public List<SessionChangeResponse> diffTemplateKeys(JsonNode before, JsonNode after) {
        return buildTemplateChanges(before, after, null, true, null);
    }

    private List<SessionChangeResponse> buildTemplateChanges(
            JsonNode before,
            JsonNode after,
            String templateName,
            boolean stillApplied,
            UUID supersededBy
    ) {
        Map<String, JsonNode> beforeMap = flatten(before);
        Map<String, JsonNode> afterMap = flatten(after);
        Set<String> keys = new TreeSet<>();
        keys.addAll(beforeMap.keySet());
        keys.addAll(afterMap.keySet());

        List<SessionChangeResponse> changes = new ArrayList<>();
        for (String key : keys) {
            JsonNode beforeValue = beforeMap.get(key);
            JsonNode afterValue = afterMap.get(key);
            if (Objects.equals(beforeValue, afterValue)) {
                continue;
            }
            changes.add(new SessionChangeResponse(
                    key,
                    templateName,
                    null,
                    null,
                    beforeValue,
                    afterValue,
                    false,
                    false,
                    stillApplied,
                    supersededBy
            ));
        }
        return changes;
    }

    private int countChangedKeys(JsonNode before, JsonNode after) {
        Map<String, JsonNode> beforeMap = flatten(before);
        Map<String, JsonNode> afterMap = flatten(after);
        Set<String> keys = new HashSet<>();
        keys.addAll(beforeMap.keySet());
        keys.addAll(afterMap.keySet());

        int count = 0;
        for (String key : keys) {
            if (!Objects.equals(beforeMap.get(key), afterMap.get(key))) {
                count++;
            }
        }
        return count;
    }

    private Map<String, JsonNode> flatten(JsonNode node) {
        Map<String, JsonNode> result = new LinkedHashMap<>();
        flattenInto(node, "", result);
        return result;
    }

    private void flattenInto(JsonNode node, String path, Map<String, JsonNode> out) {
        if (node == null || node.isNull()) {
            if (!path.isEmpty()) {
                out.put(path, NullNode.getInstance());
            }
            return;
        }
        if (node.isObject()) {
            Iterator<Map.Entry<String, JsonNode>> fields = node.fields();
            while (fields.hasNext()) {
                Map.Entry<String, JsonNode> field = fields.next();
                String nextPath = path.isEmpty() ? field.getKey() : path + "." + field.getKey();
                flattenInto(field.getValue(), nextPath, out);
            }
            return;
        }
        if (node.isArray()) {
            for (int index = 0; index < node.size(); index++) {
                flattenInto(node.get(index), path + "[" + index + "]", out);
            }
            return;
        }
        if (!path.isEmpty()) {
            out.put(path, node);
        }
    }

    private OverrideState readCurrentOverride(UUID projectId, UUID scopeId, UUID templateId, String configKey) {
        List<OverrideState> rows = jdbcTemplate.query(
                "SELECT value, is_deleted FROM configuration_overrides "
                        + "WHERE project_id = ? AND scope_id = ? AND template_config_id = ? AND config_key = ?",
                (rs, rowNum) -> {
                    String json = rs.getString("value");
                    JsonNode value = json == null ? null : parseJson(json);
                    return new OverrideState(value, rs.getBoolean("is_deleted"), true);
                },
                projectId, scopeId, templateId, configKey);
        return rows.isEmpty() ? new OverrideState(null, false, false) : rows.get(0);
    }

    private void applyOverride(
            UUID projectId,
            UUID scopeId,
            UUID templateId,
            String configKey,
            JsonNode value,
            boolean deleted,
            UUID actorId
    ) {
        if (value == null && !deleted) {
            jdbcTemplate.update(
                    "DELETE FROM configuration_overrides "
                            + "WHERE project_id = ? AND scope_id = ? AND template_config_id = ? AND config_key = ?",
                    projectId, scopeId, templateId, configKey);
            return;
        }

        jdbcTemplate.update(
                "INSERT INTO configuration_overrides "
                        + "(project_id, scope_id, template_config_id, config_key, value, is_deleted, created_by) "
                        + "VALUES (?, ?, ?, ?, ?::jsonb, ?, ?) "
                        + "ON CONFLICT (project_id, scope_id, template_config_id, config_key) "
                        + "DO UPDATE SET value = EXCLUDED.value, is_deleted = EXCLUDED.is_deleted",
                projectId,
                scopeId,
                templateId,
                configKey,
                value == null ? null : value.toString(),
                deleted,
                actorId);
    }

    private boolean sameOverrideState(OverrideState current, JsonNode targetValue, boolean targetDeleted) {
        return current.deleted() == targetDeleted
                && Objects.equals(current.value(), targetValue);
    }

    private TemplateVersionState templateAfterState(
            ConfigurationSnapshot snapshot,
            Configuration currentTemplate
    ) {
        return configurationSnapshotRepository
                .findFirstByConfigurationIdAndVersionGreaterThanOrderByVersionAsc(
                        snapshot.getConfigurationId(), snapshot.getVersion())
                .map(this::snapshotState)
                .orElseGet(() -> new TemplateVersionState(
                        currentTemplate.getVersion(),
                        currentTemplate.getRawContent(),
                        currentTemplate.getParsedContent()));
    }

    private TemplateVersionState snapshotState(ConfigurationSnapshot snapshot) {
        return new TemplateVersionState(
                snapshot.getVersion(),
                snapshot.getRawContent(),
                snapshot.getParsedContent());
    }

    private Map<UUID, ScopeLabel> resolveScopeLabels(Collection<UUID> scopeIds) {
        if (scopeIds.isEmpty()) {
            return Map.of();
        }

        List<Scope> scopes = scopeRepository.findAllById(scopeIds);
        Set<UUID> projectIds = scopes.stream()
                .map(Scope::getProjectId)
                .collect(Collectors.toSet());
        Map<UUID, String> projectNames = projectRepository.findAllById(projectIds).stream()
                .collect(Collectors.toMap(Project::getId, Project::getProjectName));

        Map<UUID, ScopeLabel> labels = new HashMap<>();
        for (Scope scope : scopes) {
            labels.put(scope.getId(), new ScopeLabel(
                    projectNames.getOrDefault(scope.getProjectId(), "Unknown project"),
                    scope.getSite() == null ? null : scope.getSite().getSiteName(),
                    scope.getEnvironment() == null ? null : scope.getEnvironment().getEnvName()
            ));
        }
        return labels;
    }

    private String formatScope(ScopeLabel label) {
        if (label == null) {
            return "Unknown scope";
        }
        if (label.site() != null && label.env() != null) {
            return label.project() + " / " + label.site() + " / " + label.env();
        }
        return label.project();
    }

    private JsonNode parseJson(String json) {
        try {
            return objectMapper.readTree(json);
        } catch (JsonProcessingException e) {
            throw new ResponseStatusException(
                    INTERNAL_SERVER_ERROR, "Failed to parse stored override value");
        }
    }

    private record ScopeLabel(String project, String site, String env) {
    }

    private record OverrideState(JsonNode value, boolean deleted, boolean exists) {
    }

    private record OverrideRestoreChange(
            ConfigurationOverrideHistory row,
            OverrideState current,
            JsonNode targetValue,
            boolean targetDeleted
    ) {
    }

    private record TemplateVersionState(Integer version, String rawContent, JsonNode parsedContent) {
    }

    public record RestoreResult(UUID newSessionId, boolean changed, String message) {
        public static RestoreResult changed(UUID newSessionId) {
            return new RestoreResult(newSessionId, true, null);
        }

        public static RestoreResult noChange(String message) {
            return new RestoreResult(null, false, message);
        }
    }
}
