package com.cloudnative.versioning;

import com.cloudnative.configuration.Configuration;
import com.cloudnative.configuration.ConfigurationFormat;
import com.cloudnative.configuration.ConfigurationKind;
import com.cloudnative.configuration.ConfigurationRepository;
import com.cloudnative.configuration.ConfigurationSnapshot;
import com.cloudnative.configuration.ConfigurationSnapshotRepository;
import com.cloudnative.configuration.ConfigurationStatus;
import com.cloudnative.identity.role.Environment;
import com.cloudnative.identity.role.Project;
import com.cloudnative.identity.role.ProjectRepository;
import com.cloudnative.identity.role.Scope;
import com.cloudnative.identity.role.ScopeRepository;
import com.cloudnative.identity.role.Site;
import com.cloudnative.identity.user.UserAccount;
import com.cloudnative.identity.user.UserAccountRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class VersionHistoryServiceTest {
    @Mock
    private ChangeSessionRepository changeSessionRepository;

    @Mock
    private ConfigurationOverrideHistoryRepository overrideHistoryRepository;

    @Mock
    private ConfigurationSnapshotRepository configurationSnapshotRepository;

    @Mock
    private ConfigurationRepository configurationRepository;

    @Mock
    private UserAccountRepository userAccountRepository;

    @Mock
    private ScopeRepository scopeRepository;

    @Mock
    private ProjectRepository projectRepository;

    @Mock
    private JdbcTemplate jdbcTemplate;

    private final ObjectMapper objectMapper = new ObjectMapper();

    @Test
    void rollbackTemplateRestoresSnapshotContentAndRecordsRollbackSnapshot() throws Exception {
        UUID originalSessionId = UUID.randomUUID();
        UUID rollbackSessionId = UUID.randomUUID();
        UUID actorId = UUID.randomUUID();
        UUID templateId = UUID.randomUUID();

        JsonNode oldContent = objectMapper.readTree("{\"replicas\":1}");
        JsonNode currentContent = objectMapper.readTree("{\"replicas\":3}");
        ConfigurationSnapshot targetSnapshot = new ConfigurationSnapshot(
                templateId,
                1,
                originalSessionId,
                "{\"replicas\":1}",
                oldContent,
                actorId
        );

        Configuration template = new Configuration(
                "deployment.json",
                ConfigurationFormat.json,
                "{\"replicas\":3}",
                currentContent,
                ConfigurationKind.template,
                ConfigurationStatus.active,
                actorId
        );
        ReflectionTestUtils.setField(template, "id", templateId);
        ReflectionTestUtils.setField(template, "version", 2);

        ChangeSession original = new ChangeSession(
                ChangeSessionType.direct,
                actorId,
                null,
                "Template: deployment.json",
                null
        );

        when(changeSessionRepository.findById(originalSessionId)).thenReturn(Optional.of(original));
        when(configurationSnapshotRepository.findFirstBySessionId(originalSessionId))
                .thenReturn(Optional.of(targetSnapshot));
        when(configurationRepository.findById(templateId)).thenReturn(Optional.of(template));
        when(changeSessionRepository.save(any(ChangeSession.class))).thenAnswer(invocation -> {
            ChangeSession saved = invocation.getArgument(0);
            ReflectionTestUtils.setField(saved, "id", rollbackSessionId);
            return saved;
        });

        VersionHistoryService.RestoreResult result = service().restoreSessionState(
                originalSessionId, RestoreTarget.before, actorId, null, "restore previous value");

        assertThat(result.newSessionId()).isEqualTo(rollbackSessionId);
        assertThat(template.getRawContent()).isEqualTo("{\"replicas\":1}");
        assertThat(template.getParsedContent()).isEqualTo(oldContent);
        assertThat(template.getVersion()).isEqualTo(3);

        ArgumentCaptor<ConfigurationSnapshot> snapshotCaptor =
                ArgumentCaptor.forClass(ConfigurationSnapshot.class);
        verify(configurationSnapshotRepository).save(snapshotCaptor.capture());
        ConfigurationSnapshot rollbackSnapshot = snapshotCaptor.getValue();
        assertThat(rollbackSnapshot.getConfigurationId()).isEqualTo(templateId);
        assertThat(rollbackSnapshot.getVersion()).isEqualTo(2);
        assertThat(rollbackSnapshot.getSessionId()).isEqualTo(rollbackSessionId);
        assertThat(rollbackSnapshot.getRawContent()).isEqualTo("{\"replicas\":3}");
        assertThat(rollbackSnapshot.getParsedContent()).isEqualTo(currentContent);
    }

    @Test
    void restoreTemplateAfterStateRestoresHistoricalVersionAndRecordsSnapshot() throws Exception {
        UUID originalSessionId = UUID.randomUUID();
        UUID restoreSessionId = UUID.randomUUID();
        UUID actorId = UUID.randomUUID();
        UUID templateId = UUID.randomUUID();

        JsonNode v1Content = objectMapper.readTree("{\"replicas\":1}");
        JsonNode v2Content = objectMapper.readTree("{\"replicas\":2}");
        JsonNode currentContent = objectMapper.readTree("{\"replicas\":4}");
        ConfigurationSnapshot v1Snapshot = new ConfigurationSnapshot(
                templateId,
                1,
                originalSessionId,
                "{\"replicas\":1}",
                v1Content,
                actorId
        );
        ConfigurationSnapshot v2Snapshot = new ConfigurationSnapshot(
                templateId,
                2,
                UUID.randomUUID(),
                "{\"replicas\":2}",
                v2Content,
                actorId
        );

        Configuration template = new Configuration(
                "deployment.json",
                ConfigurationFormat.json,
                "{\"replicas\":4}",
                currentContent,
                ConfigurationKind.template,
                ConfigurationStatus.active,
                actorId
        );
        ReflectionTestUtils.setField(template, "id", templateId);
        ReflectionTestUtils.setField(template, "version", 4);

        ChangeSession original = new ChangeSession(
                ChangeSessionType.direct,
                actorId,
                null,
                "Template: deployment.json",
                null
        );

        when(changeSessionRepository.findById(originalSessionId)).thenReturn(Optional.of(original));
        when(configurationSnapshotRepository.findFirstBySessionId(originalSessionId))
                .thenReturn(Optional.of(v1Snapshot));
        when(configurationRepository.findById(templateId)).thenReturn(Optional.of(template));
        when(configurationSnapshotRepository.findFirstByConfigurationIdAndVersionGreaterThanOrderByVersionAsc(
                templateId, 1)).thenReturn(Optional.of(v2Snapshot));
        when(changeSessionRepository.save(any(ChangeSession.class))).thenAnswer(invocation -> {
            ChangeSession saved = invocation.getArgument(0);
            ReflectionTestUtils.setField(saved, "id", restoreSessionId);
            return saved;
        });

        VersionHistoryService.RestoreResult result =
                service().restoreSessionState(originalSessionId, RestoreTarget.after, actorId, null, "restore v2");

        assertThat(result.changed()).isTrue();
        assertThat(result.newSessionId()).isEqualTo(restoreSessionId);
        assertThat(template.getRawContent()).isEqualTo("{\"replicas\":2}");
        assertThat(template.getParsedContent()).isEqualTo(v2Content);
        assertThat(template.getVersion()).isEqualTo(5);

        ArgumentCaptor<ConfigurationSnapshot> snapshotCaptor =
                ArgumentCaptor.forClass(ConfigurationSnapshot.class);
        verify(configurationSnapshotRepository).save(snapshotCaptor.capture());
        ConfigurationSnapshot restoreSnapshot = snapshotCaptor.getValue();
        assertThat(restoreSnapshot.getConfigurationId()).isEqualTo(templateId);
        assertThat(restoreSnapshot.getVersion()).isEqualTo(4);
        assertThat(restoreSnapshot.getSessionId()).isEqualTo(restoreSessionId);
        assertThat(restoreSnapshot.getRawContent()).isEqualTo("{\"replicas\":4}");
        assertThat(restoreSnapshot.getParsedContent()).isEqualTo(currentContent);
    }

    @Test
    @SuppressWarnings({"unchecked", "rawtypes"})
    void restoreOverrideAfterStateAppliesHistoricalValuesAndRecordsHistory() throws Exception {
        UUID originalSessionId = UUID.randomUUID();
        UUID restoreSessionId = UUID.randomUUID();
        UUID actorId = UUID.randomUUID();
        UUID projectId = UUID.randomUUID();
        UUID scopeId = UUID.randomUUID();
        UUID templateId = UUID.randomUUID();

        JsonNode beforeValue = objectMapper.readTree("1");
        JsonNode afterValue = objectMapper.readTree("2");
        ConfigurationOverrideHistory history = new ConfigurationOverrideHistory(
                originalSessionId,
                projectId,
                scopeId,
                templateId,
                "service.replicas",
                beforeValue,
                afterValue,
                false,
                false
        );

        ChangeSession original = new ChangeSession(
                ChangeSessionType.direct,
                actorId,
                null,
                "Override: service.replicas",
                null
        );

        when(changeSessionRepository.findById(originalSessionId)).thenReturn(Optional.of(original));
        when(configurationSnapshotRepository.findFirstBySessionId(originalSessionId))
                .thenReturn(Optional.empty());
        when(overrideHistoryRepository.findBySessionId(originalSessionId)).thenReturn(List.of(history));
        when(jdbcTemplate.query(anyString(), any(RowMapper.class), any(), any(), any(), any()))
                .thenReturn(List.of());
        when(jdbcTemplate.update(anyString(), any(), any(), any(), any(), any(), any(), any()))
                .thenReturn(1);
        when(changeSessionRepository.save(any(ChangeSession.class))).thenAnswer(invocation -> {
            ChangeSession saved = invocation.getArgument(0);
            ReflectionTestUtils.setField(saved, "id", restoreSessionId);
            return saved;
        });

        VersionHistoryService.RestoreResult result =
                service().restoreSessionState(originalSessionId, RestoreTarget.after, actorId, null, "restore after");

        assertThat(result.changed()).isTrue();
        assertThat(result.newSessionId()).isEqualTo(restoreSessionId);

        ArgumentCaptor<ConfigurationOverrideHistory> historyCaptor =
                ArgumentCaptor.forClass(ConfigurationOverrideHistory.class);
        verify(overrideHistoryRepository).save(historyCaptor.capture());
        ConfigurationOverrideHistory restoreHistory = historyCaptor.getValue();
        assertThat(restoreHistory.getSessionId()).isEqualTo(restoreSessionId);
        assertThat(restoreHistory.getProjectId()).isEqualTo(projectId);
        assertThat(restoreHistory.getScopeId()).isEqualTo(scopeId);
        assertThat(restoreHistory.getTemplateConfigId()).isEqualTo(templateId);
        assertThat(restoreHistory.getConfigKey()).isEqualTo("service.replicas");
        assertThat(restoreHistory.getBeforeValue()).isNull();
        assertThat(restoreHistory.getAfterValue()).isEqualTo(afterValue);
        assertThat(restoreHistory.isBeforeDeleted()).isFalse();
        assertThat(restoreHistory.isAfterDeleted()).isFalse();
    }



    @Test
    void diffTemplateKeysFlattensNestedArraysNullsAndSkipsUnchangedValues() throws Exception {
        JsonNode before = objectMapper.readTree("""
                {"service":{"port":8080,"hosts":["a","b"],"nullable":null}}
                """);
        JsonNode after = objectMapper.readTree("""
                {"service":{"port":9090,"hosts":["a","c"],"enabled":true}}
                """);

        var changes = service().diffTemplateKeys(before, after);

        assertThat(changes).extracting("key")
                .containsExactly("service.enabled", "service.hosts[1]", "service.nullable", "service.port");
        assertThat(changes).allMatch(change -> change.stillApplied());
    }

    @Test
    void listSessionsSummarizesOverrideAndTemplateSessionsWithActorsAndScopeLabels() throws Exception {
        UUID actorId = UUID.randomUUID();
        UUID overrideSessionId = UUID.randomUUID();
        UUID templateSessionId = UUID.randomUUID();
        UUID projectId = UUID.randomUUID();
        UUID scopeId = UUID.randomUUID();
        UUID templateId = UUID.randomUUID();

        ChangeSession overrideSession = session(overrideSessionId, ChangeSessionType.direct, actorId, "Override values");
        ChangeSession templateSession = session(templateSessionId, ChangeSessionType.direct, actorId, "Template: app.yaml");
        ConfigurationOverrideHistory history = new ConfigurationOverrideHistory(
                overrideSessionId, projectId, scopeId, templateId, "service.port",
                objectMapper.readTree("8080"), objectMapper.readTree("9090"), false, false);
        ConfigurationSnapshot snapshot = new ConfigurationSnapshot(
                templateId, 1, templateSessionId, "{\"port\":8080}", objectMapper.readTree("{\"port\":8080}"), actorId);
        Configuration template = template(templateId, "app.yaml", "{\"port\":9090}", objectMapper.readTree("{\"port\":9090}"), 2);
        UserAccount user = new UserAccount("alice", "hash");
        ReflectionTestUtils.setField(user, "id", actorId);

        when(changeSessionRepository.findAllByOrderByCreatedAtDesc()).thenReturn(List.of(overrideSession, templateSession));
        when(overrideHistoryRepository.findBySessionIdIn(List.of(overrideSessionId, templateSessionId))).thenReturn(List.of(history));
        when(configurationSnapshotRepository.findBySessionIdIn(List.of(overrideSessionId, templateSessionId))).thenReturn(List.of(snapshot));
        when(configurationRepository.findAllById(any())).thenReturn(List.of(template));
        when(userAccountRepository.findAllById(any())).thenReturn(List.of(user));
        mockScope(scopeId, projectId, "Core API", "Taipei", "Production");

        var summaries = service().listSessions();

        assertThat(summaries).hasSize(2);
        assertThat(summaries.get(0).actorName()).isEqualTo("alice");
        assertThat(summaries.get(0).changeCount()).isEqualTo(1);
        assertThat(summaries.get(0).scopes()).containsExactly("Core API / Taipei / Production");
        assertThat(summaries.get(1).scopes()).containsExactly("app.yaml");
        assertThat(summaries.get(1).changeCount()).isEqualTo(1);
    }

    @Test
    void listSessionsReturnsEmptyWithoutRepositoryFanOut() {
        when(changeSessionRepository.findAllByOrderByCreatedAtDesc()).thenReturn(List.of());

        assertThat(service().listSessions()).isEmpty();

        verify(overrideHistoryRepository, never()).findBySessionIdIn(any());
    }

    @Test
    void getOverrideSessionDetailMarksSupersededChangesAndResolvesScopeLabels() throws Exception {
        UUID actorId = UUID.randomUUID();
        UUID sessionId = UUID.randomUUID();
        UUID supersedingSessionId = UUID.randomUUID();
        UUID projectId = UUID.randomUUID();
        UUID scopeId = UUID.randomUUID();
        UUID templateId = UUID.randomUUID();
        ChangeSession original = session(sessionId, ChangeSessionType.direct, actorId, "Override values");
        UserAccount user = new UserAccount("alice", "hash");
        ReflectionTestUtils.setField(user, "id", actorId);
        ConfigurationOverrideHistory history = new ConfigurationOverrideHistory(
                sessionId, projectId, scopeId, templateId, "service.port",
                objectMapper.readTree("8080"), objectMapper.readTree("9090"), false, false);
        ConfigurationOverrideHistory newer = new ConfigurationOverrideHistory(
                supersedingSessionId, projectId, scopeId, templateId, "service.port",
                objectMapper.readTree("9090"), objectMapper.readTree("7070"), false, false);

        when(changeSessionRepository.findById(sessionId)).thenReturn(Optional.of(original));
        when(userAccountRepository.findById(actorId)).thenReturn(Optional.of(user));
        when(configurationSnapshotRepository.findFirstBySessionId(sessionId)).thenReturn(Optional.empty());
        when(overrideHistoryRepository.findBySessionId(sessionId)).thenReturn(List.of(history));
        when(overrideHistoryRepository.findByProjectIdAndScopeIdAndTemplateConfigIdAndConfigKeyAndCreatedAtGreaterThanOrderByCreatedAtAsc(
                any(), any(), any(), anyString(), any())).thenReturn(List.of(newer));
        mockScope(scopeId, projectId, "Core API", "Taipei", "Production");

        var detail = service().getSessionDetail(sessionId);

        assertThat(detail.actorName()).isEqualTo("alice");
        assertThat(detail.resourceKind()).isEqualTo("override");
        assertThat(detail.stillApplied()).isFalse();
        assertThat(detail.supersededBy()).isEqualTo(supersedingSessionId);
        assertThat(detail.changes()).hasSize(1);
        assertThat(detail.changes().get(0).project()).isEqualTo("Core API");
        assertThat(detail.changes().get(0).site()).isEqualTo("Taipei");
        assertThat(detail.changes().get(0).env()).isEqualTo("Production");
        assertThat(detail.changes().get(0).stillApplied()).isFalse();
    }

    @Test
    void getTemplateSessionDetailUsesNextSnapshotAsAfterState() throws Exception {
        UUID actorId = UUID.randomUUID();
        UUID sessionId = UUID.randomUUID();
        UUID nextSessionId = UUID.randomUUID();
        UUID templateId = UUID.randomUUID();
        ChangeSession original = session(sessionId, ChangeSessionType.direct, actorId, "Template: app.yaml");
        ConfigurationSnapshot snapshot = new ConfigurationSnapshot(
                templateId, 1, sessionId, "{\"port\":8080}", objectMapper.readTree("{\"port\":8080}"), actorId);
        ConfigurationSnapshot next = new ConfigurationSnapshot(
                templateId, 2, nextSessionId, "{\"port\":9090}", objectMapper.readTree("{\"port\":9090}"), actorId);
        Configuration template = template(templateId, "app.yaml", "{\"port\":7070}", objectMapper.readTree("{\"port\":7070}"), 3);

        when(changeSessionRepository.findById(sessionId)).thenReturn(Optional.of(original));
        when(userAccountRepository.findById(actorId)).thenReturn(Optional.empty());
        when(configurationSnapshotRepository.findFirstBySessionId(sessionId)).thenReturn(Optional.of(snapshot));
        when(configurationSnapshotRepository.findFirstByConfigurationIdAndVersionGreaterThanOrderByVersionAsc(templateId, 1))
                .thenReturn(Optional.of(next));
        when(configurationRepository.findById(templateId)).thenReturn(Optional.of(template));

        var detail = service().getSessionDetail(sessionId);

        assertThat(detail.resourceKind()).isEqualTo("template");
        assertThat(detail.stillApplied()).isFalse();
        assertThat(detail.supersededBy()).isEqualTo(nextSessionId);
        assertThat(detail.versionFrom()).isEqualTo(1);
        assertThat(detail.versionTo()).isEqualTo(2);
        assertThat(detail.changes()).hasSize(1);
        assertThat(detail.changes().get(0).project()).isEqualTo("app.yaml");
    }

    @Test
    void restoreRejectsMissingTargetMissingSessionAndEmptyOverrideHistory() {
        UUID sessionId = UUID.randomUUID();
        UUID actorId = UUID.randomUUID();

        assertThatThrownBy(() -> service().restoreSessionState(sessionId, null, actorId, null, "notes"))
                .hasMessageContaining("Restore target is required");

        when(changeSessionRepository.findById(sessionId)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> service().restoreSessionState(sessionId, RestoreTarget.before, actorId, null, "notes"))
                .hasMessageContaining("Change session not found");

        ChangeSession session = session(sessionId, ChangeSessionType.direct, actorId, "No changes");
        when(changeSessionRepository.findById(sessionId)).thenReturn(Optional.of(session));
        when(configurationSnapshotRepository.findFirstBySessionId(sessionId)).thenReturn(Optional.empty());
        when(overrideHistoryRepository.findBySessionId(sessionId)).thenReturn(List.of());

        assertThatThrownBy(() -> service().restoreSessionState(sessionId, RestoreTarget.before, actorId, null, "notes"))
                .hasMessageContaining("Change session has no changes to restore");
    }

    private VersionHistoryService service() {
        return new VersionHistoryService(
                changeSessionRepository,
                overrideHistoryRepository,
                configurationSnapshotRepository,
                configurationRepository,
                userAccountRepository,
                scopeRepository,
                projectRepository,
                jdbcTemplate,
                objectMapper,
                new com.cloudnative.configuration.ConfigurationContentParser(objectMapper)
        );
    }

    private ChangeSession session(UUID id, ChangeSessionType type, UUID actorId, String title) {
        ChangeSession session = new ChangeSession(type, actorId, null, title, "notes");
        ReflectionTestUtils.setField(session, "id", id);
        return session;
    }

    private Configuration template(UUID id, String name, String raw, JsonNode parsed, int version) {
        Configuration template = new Configuration(
                name,
                ConfigurationFormat.json,
                raw,
                parsed,
                ConfigurationKind.template,
                ConfigurationStatus.active,
                null
        );
        ReflectionTestUtils.setField(template, "id", id);
        ReflectionTestUtils.setField(template, "version", version);
        return template;
    }

    private void mockScope(UUID scopeId, UUID projectId, String projectName, String siteName, String envName) {
        Project project = new Project("core-api", projectName);
        ReflectionTestUtils.setField(project, "id", projectId);
        Site site = mock(Site.class);
        when(site.getSiteName()).thenReturn(siteName);
        Environment environment = mock(Environment.class);
        when(environment.getEnvName()).thenReturn(envName);
        Scope scope = new Scope(projectId, site, environment);
        ReflectionTestUtils.setField(scope, "id", scopeId);
        when(scopeRepository.findAllById(any())).thenReturn(List.of(scope));
        when(projectRepository.findAllById(any())).thenReturn(List.of(project));
    }

}
