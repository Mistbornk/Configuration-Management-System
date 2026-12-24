package com.cloudnative.identity.security;

import com.cloudnative.configuration.ConfigurationContentParser;
import com.cloudnative.configuration.ConfigurationFormat;
import com.cloudnative.configuration.SecretMaskingService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.springframework.core.MethodParameter;
import org.springframework.http.MediaType;
import org.springframework.http.converter.HttpMessageConverter;
import org.springframework.http.converter.json.MappingJackson2HttpMessageConverter;
import org.springframework.http.server.ServerHttpRequest;
import org.springframework.http.server.ServerHttpResponse;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.servlet.mvc.method.annotation.ResponseBodyAdvice;

/** A single disclosure boundary for configuration, override and history JSON. */
@RestControllerAdvice
public class SecretResponseAdvice implements ResponseBodyAdvice<Object> {
    private final org.springframework.beans.factory.ObjectProvider<RoleGuard> roles;
    private final ObjectMapper mapper;
    private final SecretMaskingService masking;
    private final ConfigurationContentParser parser;

    public SecretResponseAdvice(org.springframework.beans.factory.ObjectProvider<RoleGuard> roles, ObjectMapper mapper) {
        this.roles = roles;
        this.mapper = mapper;
        this.masking = new SecretMaskingService(mapper);
        this.parser = new ConfigurationContentParser(mapper);
    }

    @Override
    public boolean supports(MethodParameter method, Class<? extends HttpMessageConverter<?>> converter) {
        return MappingJackson2HttpMessageConverter.class.isAssignableFrom(converter);
    }

    @Override
    public Object beforeBodyWrite(Object body, MethodParameter method, MediaType mediaType,
                                  Class<? extends HttpMessageConverter<?>> converter,
                                  ServerHttpRequest request, ServerHttpResponse response) {
        // Authentication contains session tokens; parse only echoes caller-supplied content,
        // never persisted data. Masking that echo would corrupt newly imported secrets.
        if (body == null || request.getURI().getPath().startsWith("/api/auth")
                || request.getURI().getPath().equals("/api/templates/parse")
                || (roles.getIfAvailable() != null && roles.getIfAvailable().canReadSecrets())) return body;
        return redact(mapper.valueToTree(body));
    }

    private JsonNode redact(JsonNode node) {
        if (node.isArray()) {
            node.forEach(this::redact);
        } else if (node instanceof ObjectNode object) {
            if (object.has("rawContent")) {
                try {
                    var format = ConfigurationFormat.valueOf(object.path("format").asText("yaml"));
                    object.put("rawContent", masking.maskRawContent(format,
                            parser.parse(format, object.path("rawContent").asText())));
                } catch (RuntimeException exception) {
                    object.put("rawContent", SecretMaskingService.MASK);
                }
            }
            for (String field : new String[]{"parsedContent", "value", "before", "after", "beforeValue", "afterValue"}) {
                if (object.has(field)) object.set(field, masking.mask(object.get(field)));
            }
            // CR diffs represent object/array changes as JSON-encoded strings.
            for (String field : new String[]{"before", "after"}) {
                JsonNode value = object.get(field);
                if (value != null && value.isTextual()) {
                    try {
                        JsonNode parsed = mapper.readTree(value.asText());
                        if (parsed != null && parsed.isContainerNode())
                            object.put(field, mapper.writeValueAsString(masking.mask(parsed)));
                    } catch (com.fasterxml.jackson.core.JsonProcessingException ignored) {
                        // A normal scalar diff is not JSON and is handled by its key below.
                    }
                }
            }
            String key = object.path("configKey").asText(object.path("key").asText(""));
            if (masking.isSensitiveKey(key)) {
                for (String field : new String[]{"value", "before", "after", "beforeValue", "afterValue"}) {
                    if (object.hasNonNull(field)) object.put(field, SecretMaskingService.MASK);
                }
            }
            object.elements().forEachRemaining(this::redact);
        }
        return node;
    }
}
