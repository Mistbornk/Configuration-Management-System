package com.cloudnative.project;

import com.cloudnative.identity.role.ScopeRepository;
import com.cloudnative.versioning.VersionHistoryService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class OverrideServiceTest {
    private static final UUID PROJECT_ID = UUID.fromString("11111111-1111-1111-1111-111111111111");
    private static final UUID SCOPE_ID = UUID.fromString("22222222-2222-2222-2222-222222222222");
    private static final UUID SESSION_ID = UUID.fromString("33333333-3333-3333-3333-333333333333");
    private static final UUID ACTOR_ID = UUID.fromString("44444444-4444-4444-4444-444444444444");
    private static final UUID TEMPLATE_ID = UUID.fromString("55555555-5555-5555-5555-555555555555");

    @Mock
    private ConfigurationOverrideRepository overrideRepository;

    @Mock
    private ScopeRepository scopeRepository;

    @Mock
    private VersionHistoryService versionHistoryService;

    private final ObjectMapper objectMapper = new ObjectMapper();

    @Test
    void listByScopeValidatesScopeAndMapsOverrides() {
        JsonNode value = objectMapper.createObjectNode().put("timeout", 60);
        ConfigurationOverride override = new ConfigurationOverride(
                PROJECT_ID,
                SCOPE_ID,
                TEMPLATE_ID,
                "database.timeout",
                value,
                ACTOR_ID
        );

        when(scopeRepository.existsByIdAndProjectId(SCOPE_ID, PROJECT_ID)).thenReturn(true);
        when(overrideRepository.findByProjectIdAndScopeIdAndIsDeletedFalse(PROJECT_ID, SCOPE_ID))
                .thenReturn(List.of(override));

        var responses = service().listByScope(PROJECT_ID, SCOPE_ID);

        assertThat(responses).hasSize(1);
        assertThat(responses.get(0).templateId()).isEqualTo(TEMPLATE_ID);
        assertThat(responses.get(0).configKey()).isEqualTo("database.timeout");
        assertThat(responses.get(0).value()).isEqualTo(value);
    }

    @Test
    void currentStateReturnsExistingOverrideStateForTemplateKey() {
        JsonNode value = objectMapper.createObjectNode().put("enabled", true);
        ConfigurationOverride override = new ConfigurationOverride(
                PROJECT_ID,
                SCOPE_ID,
                TEMPLATE_ID,
                "feature.enabled",
                value,
                ACTOR_ID
        );
        override.markDeleted();

        when(overrideRepository.findByProjectIdAndScopeIdAndTemplateConfigIdAndConfigKey(
                PROJECT_ID, SCOPE_ID, TEMPLATE_ID, "feature.enabled"))
                .thenReturn(Optional.of(override));

        var state = service().currentState(PROJECT_ID, SCOPE_ID, TEMPLATE_ID, "feature.enabled");

        assertThat(state.value()).isNull();
        assertThat(state.deleted()).isTrue();
    }

    @Test
    void currentStateReturnsEmptyStateWhenOverrideIsMissing() {
        when(overrideRepository.findByProjectIdAndScopeIdAndTemplateConfigIdAndConfigKey(
                PROJECT_ID, SCOPE_ID, TEMPLATE_ID, "feature.enabled"))
                .thenReturn(Optional.empty());

        var state = service().currentState(PROJECT_ID, SCOPE_ID, TEMPLATE_ID, "feature.enabled");

        assertThat(state.value()).isNull();
        assertThat(state.deleted()).isFalse();
    }

    @Test
    void applyChangeUpdatesExistingOverrideAndRecordsHistory() {
        when(scopeRepository.findLockedById(SCOPE_ID)).thenReturn(Optional.of(new com.cloudnative.identity.role.Scope(PROJECT_ID)));
        JsonNode before = objectMapper.createObjectNode().put("timeout", 30);
        JsonNode after = objectMapper.createObjectNode().put("timeout", 60);
        ConfigurationOverride override = new ConfigurationOverride(
                PROJECT_ID,
                SCOPE_ID,
                TEMPLATE_ID,
                "database.timeout",
                before,
                ACTOR_ID
        );

        when(scopeRepository.existsByIdAndProjectId(SCOPE_ID, PROJECT_ID)).thenReturn(true);
        when(overrideRepository.findByProjectIdAndScopeIdAndTemplateConfigIdAndConfigKey(
                PROJECT_ID, SCOPE_ID, TEMPLATE_ID, "database.timeout"))
                .thenReturn(Optional.of(override));

        service().applyChange(
                SESSION_ID,
                PROJECT_ID,
                SCOPE_ID,
                TEMPLATE_ID,
                "database.timeout",
                after,
                false,
                ACTOR_ID
        );

        assertThat(override.getValue()).isEqualTo(after);
        assertThat(override.isDeleted()).isFalse();
        verify(overrideRepository, never()).save(any());
        verify(versionHistoryService).recordOverrideChange(
                SESSION_ID,
                PROJECT_ID,
                SCOPE_ID,
                TEMPLATE_ID,
                "database.timeout",
                before,
                after,
                false,
                false
        );
    }

    @Test
    void applyChangeCreatesNewOverrideWhenMissing() {
        when(scopeRepository.findLockedById(SCOPE_ID)).thenReturn(Optional.of(new com.cloudnative.identity.role.Scope(PROJECT_ID)));
        JsonNode value = objectMapper.createObjectNode().put("pool", 10);

        when(scopeRepository.existsByIdAndProjectId(SCOPE_ID, PROJECT_ID)).thenReturn(true);
        when(overrideRepository.findByProjectIdAndScopeIdAndTemplateConfigIdAndConfigKey(
                PROJECT_ID, SCOPE_ID, TEMPLATE_ID, "database.pool"))
                .thenReturn(Optional.empty());

        service().applyChange(
                SESSION_ID,
                PROJECT_ID,
                SCOPE_ID,
                TEMPLATE_ID,
                "database.pool",
                value,
                false,
                ACTOR_ID
        );

        ArgumentCaptor<ConfigurationOverride> captor =
                ArgumentCaptor.forClass(ConfigurationOverride.class);
        verify(overrideRepository).save(captor.capture());
        assertThat(captor.getValue().getProjectId()).isEqualTo(PROJECT_ID);
        assertThat(captor.getValue().getScopeId()).isEqualTo(SCOPE_ID);
        assertThat(captor.getValue().getTemplateConfigId()).isEqualTo(TEMPLATE_ID);
        assertThat(captor.getValue().getConfigKey()).isEqualTo("database.pool");
        assertThat(captor.getValue().getValue()).isEqualTo(value);
        verify(versionHistoryService).recordOverrideChange(
                SESSION_ID,
                PROJECT_ID,
                SCOPE_ID,
                TEMPLATE_ID,
                "database.pool",
                null,
                value,
                false,
                false
        );
    }

    @Test
    void applyChangeMarksExistingOverrideDeletedAndRecordsHistory() {
        when(scopeRepository.findLockedById(SCOPE_ID)).thenReturn(Optional.of(new com.cloudnative.identity.role.Scope(PROJECT_ID)));
        JsonNode before = objectMapper.createObjectNode().put("enabled", true);
        ConfigurationOverride override = new ConfigurationOverride(
                PROJECT_ID,
                SCOPE_ID,
                TEMPLATE_ID,
                "feature.enabled",
                before,
                ACTOR_ID
        );

        when(scopeRepository.existsByIdAndProjectId(SCOPE_ID, PROJECT_ID)).thenReturn(true);
        when(overrideRepository.findByProjectIdAndScopeIdAndTemplateConfigIdAndConfigKey(
                PROJECT_ID, SCOPE_ID, TEMPLATE_ID, "feature.enabled"))
                .thenReturn(Optional.of(override));

        service().applyChange(
                SESSION_ID,
                PROJECT_ID,
                SCOPE_ID,
                TEMPLATE_ID,
                "feature.enabled",
                null,
                true,
                ACTOR_ID
        );

        assertThat(override.getValue()).isNull();
        assertThat(override.isDeleted()).isTrue();
        verify(versionHistoryService).recordOverrideChange(
                SESSION_ID,
                PROJECT_ID,
                SCOPE_ID,
                TEMPLATE_ID,
                "feature.enabled",
                before,
                null,
                false,
                true
        );
    }

    @Test
    void validateScopeRejectsUnknownScope() {
        when(scopeRepository.existsByIdAndProjectId(SCOPE_ID, PROJECT_ID)).thenReturn(false);

        OverrideService service = service();

        assertThatThrownBy(() -> service.validateScope(PROJECT_ID, SCOPE_ID))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("Project scope not found");
    }

    private OverrideService service() {
        return new OverrideService(overrideRepository, scopeRepository, versionHistoryService);
    }
}
