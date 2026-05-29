package com.cloudnative.configuration;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class SecretMaskingServiceTest {
    private final ObjectMapper objectMapper = new ObjectMapper();
    private final SecretMaskingService service = new SecretMaskingService(objectMapper);

    @Test
    void masksSensitiveKeysRecursivelyInObjectsAndArrays() throws Exception {
        var input = objectMapper.readTree("""
                {
                  "database": {
                    "password": "secret",
                    "users": [
                      {"name": "alice", "api_key": "key-1"},
                      {"name": "bob", "token": "token-2"}
                    ]
                  },
                  "publicValue": "visible"
                }
                """);

        var masked = service.mask(input);

        assertThat(masked.path("database").path("password").asText()).isEqualTo(SecretMaskingService.MASK);
        assertThat(masked.path("database").path("users").get(0).path("api_key").asText()).isEqualTo(SecretMaskingService.MASK);
        assertThat(masked.path("database").path("users").get(1).path("token").asText()).isEqualTo(SecretMaskingService.MASK);
        assertThat(masked.path("publicValue").asText()).isEqualTo("visible");
    }

    @Test
    void masksRawContentForJsonYamlAndProperties() throws Exception {
        var input = objectMapper.readTree("""
                {
                  "database": {"password": "secret", "host": "db.internal"},
                  "tokens": ["one", "two"],
                  "nullable": null
                }
                """);

        assertThat(service.maskRawContent(ConfigurationFormat.json, input))
                .contains(SecretMaskingService.MASK)
                .doesNotContain("secret");
        assertThat(service.maskRawContent(ConfigurationFormat.yaml, input))
                .contains(SecretMaskingService.MASK)
                .doesNotContain("secret");
        assertThat(service.maskRawContent(ConfigurationFormat.properties, input))
                .contains("database.password=" + SecretMaskingService.MASK)
                .contains("tokens=" + SecretMaskingService.MASK)
                .contains("nullable=");
    }

    @Test
    void handlesNullScalarAndKeySpecificMasking() {
        assertThat(service.mask(null)).isNull();
        assertThat(service.mask(objectMapper.nullNode()).isNull()).isTrue();
        assertThat(service.maskValueForKey("private-key", objectMapper.getNodeFactory().textNode("abc")).asText())
                .isEqualTo(SecretMaskingService.MASK);
        assertThat(service.maskValueForKey("displayName", objectMapper.getNodeFactory().textNode("Alice")).asText())
                .isEqualTo("Alice");
        assertThat(service.isSensitiveKey(null)).isFalse();
        assertThat(service.isSensitiveKey("credentialsRef")).isTrue();
    }
}
