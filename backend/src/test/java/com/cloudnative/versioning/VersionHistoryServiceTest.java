package com.cloudnative.versioning;

import com.cloudnative.configuration.Configuration;
import com.cloudnative.configuration.ConfigurationFormat;
import com.cloudnative.configuration.ConfigurationKind;
import com.cloudnative.configuration.ConfigurationRepository;
import com.cloudnative.configuration.ConfigurationSnapshot;
import com.cloudnative.configuration.ConfigurationSnapshotRepository;
import com.cloudnative.configuration.ConfigurationStatus;
import com.cloudnative.identity.role.ProjectRepository;
import com.cloudnative.identity.role.ScopeRepository;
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
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.any;
import static org.mockito.Mockito.verify;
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

        UUID result = service().rollback(originalSessionId, actorId, "restore previous value");

        assertThat(result).isEqualTo(rollbackSessionId);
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
                service().restoreSessionState(originalSessionId, RestoreTarget.after, actorId, "restore v2");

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
                service().restoreSessionState(originalSessionId, RestoreTarget.after, actorId, "restore after");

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
                objectMapper
        );
    }
}
