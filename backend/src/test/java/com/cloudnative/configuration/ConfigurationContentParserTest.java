package com.cloudnative.configuration;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class ConfigurationContentParserTest {
    private final ConfigurationContentParser parser = new ConfigurationContentParser(new ObjectMapper());

    @Test
    void parsesYamlContent() {
        JsonNode parsed = parser.parse(ConfigurationFormat.yaml, """
                service:
                  replicas: 3
                """);

        assertThat(parsed.path("service").path("replicas").asInt()).isEqualTo(3);
    }

    @Test
    void parsesJsonContent() {
        JsonNode parsed = parser.parse(ConfigurationFormat.json, """
                {"service":{"replicas":5}}
                """);

        assertThat(parsed.path("service").path("replicas").asInt()).isEqualTo(5);
    }

    @Test
    void parsesPropertiesContent() {
        JsonNode parsed = parser.parse(ConfigurationFormat.properties, """
                service.replicas=7
                service.name=payment
                feature.enabled=true
                """);

        assertThat(parsed.path("service").path("replicas").asText()).isEqualTo("7");
        assertThat(parsed.path("service").path("name").asText()).isEqualTo("payment");
        assertThat(parsed.path("feature").path("enabled").asText()).isEqualTo("true");
    }

    @Test
    void parsesPropertiesContentWithCommentsAndBlankLines() {
        JsonNode parsed = parser.parse(ConfigurationFormat.properties, """
                # service settings

                service.replicas=7

                ! feature flag
                feature.enabled=true
                """);

        assertThat(parsed.path("service").path("replicas").asText()).isEqualTo("7");
        assertThat(parsed.path("feature").path("enabled").asText()).isEqualTo("true");
    }

    @Test
    void rejectsInvalidJsonContent() {
        assertThatThrownBy(() -> parser.parse(ConfigurationFormat.json, "{"))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("400 BAD_REQUEST");
    }

    @Test
    void rejectsInvalidYamlContent() {
        assertThatThrownBy(() -> parser.parse(ConfigurationFormat.yaml, """
                service:
                  - invalid:
                """))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("400 BAD_REQUEST");
    }
}
