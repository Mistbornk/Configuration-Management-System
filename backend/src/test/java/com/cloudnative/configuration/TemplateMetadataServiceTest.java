package com.cloudnative.configuration;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class TemplateMetadataServiceTest {
    private final ObjectMapper objectMapper = new ObjectMapper();

    @Test
    void reportsNoWarningWhenTemplateHasNoTypeOrBaseline() throws Exception {
        ConfigurationRepository repository = mock(ConfigurationRepository.class);
        TemplateMetadataService service = new TemplateMetadataService(repository, new TemplateKeyPathExtractor());

        Configuration untyped = template("app.yaml", null, "{\"service\":{\"port\":8080}}", ConfigurationStatus.active);

        assertThat(service.describe(untyped).keyConsistency().consistent()).isTrue();

        TemplateType type = new TemplateType("app", "Application", "App config");
        UUID typeId = UUID.randomUUID();
        org.springframework.test.util.ReflectionTestUtils.setField(type, "id", typeId);
        Configuration typed = template("app-prod.yaml", type, "{\"service\":{\"port\":8080}}", ConfigurationStatus.draft);
        when(repository.findFirstByKindAndTemplateType_IdAndStatusAndDeletedAtIsNullOrderByCreatedAtAsc(
                ConfigurationKind.template, typeId, ConfigurationStatus.active)).thenReturn(Optional.empty());
        when(repository.findFirstByKindAndTemplateType_IdAndDeletedAtIsNullOrderByCreatedAtAsc(
                ConfigurationKind.template, typeId)).thenReturn(Optional.empty());

        assertThat(service.describe(typed).keyConsistency().consistent()).isTrue();
    }

    @Test
    void comparesTemplateKeysAgainstActiveBaseline() throws Exception {
        ConfigurationRepository repository = mock(ConfigurationRepository.class);
        TemplateMetadataService service = new TemplateMetadataService(repository, new TemplateKeyPathExtractor());
        TemplateType type = new TemplateType("app", "Application", "App config");
        UUID typeId = UUID.randomUUID();
        org.springframework.test.util.ReflectionTestUtils.setField(type, "id", typeId);

        Configuration baseline = template("baseline.yaml", type, "{\"service\":{\"port\":8080,\"host\":\"app\"}}", ConfigurationStatus.active);
        Configuration current = template("current.yaml", type, "{\"service\":{\"port\":9090},\"feature\":true}", ConfigurationStatus.draft);
        when(repository.findFirstByKindAndTemplateType_IdAndStatusAndDeletedAtIsNullOrderByCreatedAtAsc(
                ConfigurationKind.template, typeId, ConfigurationStatus.active)).thenReturn(Optional.of(baseline));

        var response = service.describe(current);

        assertThat(response.keyPaths()).contains("service.port", "feature");
        assertThat(response.keyConsistency().consistent()).isFalse();
        assertThat(response.keyConsistency().baselineTemplateName()).isEqualTo("baseline.yaml");
        assertThat(response.keyConsistency().missingKeys()).containsExactly("service.host");
        assertThat(response.keyConsistency().extraKeys()).containsExactly("feature");
    }

    private Configuration template(String name, TemplateType type, String json, ConfigurationStatus status) throws Exception {
        return new Configuration(
                name,
                ConfigurationFormat.json,
                json,
                objectMapper.readTree(json),
                ConfigurationKind.template,
                type,
                status,
                null
        );
    }
}
