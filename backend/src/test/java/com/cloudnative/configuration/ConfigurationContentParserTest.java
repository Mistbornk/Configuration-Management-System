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
                service: [unclosed
                """))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("400 BAD_REQUEST");
    }

    @org.junit.jupiter.api.Test
    void maskedListItemsKeepTheirOwnSecretWhenItemsAreRemovedMovedOrEdited() throws Exception {
        String earlier = "[{'name':'a','port':1,'password':'pa'},{'name':'b','port':1,'password':'pb'}]";

        assertPreserved(earlier, "[{'name':'b','port':1,'password':'MASK'}]",
                "[{'name':'b','port':1,'password':'pb'}]");
        assertPreserved(earlier, "[{'name':'b','port':1,'password':'MASK'},{'name':'a','port':1,'password':'MASK'}]",
                "[{'name':'b','port':1,'password':'pb'},{'name':'a','port':1,'password':'pa'}]");
        assertPreserved(earlier, "[{'name':'a','port':2,'password':'MASK'},{'name':'b','port':1,'password':'MASK'}]",
                "[{'name':'a','port':2,'password':'pa'},{'name':'b','port':1,'password':'pb'}]");
        assertPreserved(earlier, "[{'name':'n','port':9,'password':'new'},{'name':'a','port':1,'password':'MASK'},{'name':'b','port':1,'password':'MASK'}]",
                "[{'name':'n','port':9,'password':'new'},{'name':'a','port':1,'password':'pa'},{'name':'b','port':1,'password':'pb'}]");
    }

    @org.junit.jupiter.api.Test
    void ambiguousMaskedListItemsAreRejected() {
        String twins = "[{'name':'x','password':'p1'},{'name':'x','password':'p2'}]";
        String users = "[{'name':'a','port':1,'password':'pa'},{'name':'b','port':2,'password':'pb'}]";

        // One of two identical-looking items was removed.
        assertRejected(twins, "[{'name':'x','password':'MASK'}]");
        // Swapped and edited at once: each resembles the other position's item.
        assertRejected(users, "[{'name':'b','port':9,'password':'MASK'},{'name':'a','port':9,'password':'MASK'}]");
        // Removed one item and edited the other.
        assertRejected(users, "[{'name':'b','port':9,'password':'MASK'}]");
    }

    private void assertPreserved(String earlier, String proposed, String expected) throws Exception {
        org.assertj.core.api.Assertions.assertThat(preserve(earlier, proposed)).isEqualTo(json(expected));
    }

    private void assertRejected(String earlier, String proposed) {
        org.assertj.core.api.Assertions.assertThatThrownBy(() -> preserve(earlier, proposed))
                .isInstanceOf(org.springframework.web.server.ResponseStatusException.class)
                .hasMessageContaining("Cannot tell which list item");
    }

    private com.fasterxml.jackson.databind.JsonNode preserve(String earlier, String proposed) throws Exception {
        return new ConfigurationContentParser(new com.fasterxml.jackson.databind.ObjectMapper())
                .preserveSecrets(json(proposed), json(earlier));
    }

    private com.fasterxml.jackson.databind.JsonNode json(String text) throws Exception {
        return new com.fasterxml.jackson.databind.ObjectMapper()
                .readTree(text.replace('\'', '"').replace("MASK", SecretMaskingService.MASK));
    }
}
