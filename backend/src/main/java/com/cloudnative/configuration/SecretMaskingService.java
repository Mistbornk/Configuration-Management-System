package com.cloudnative.configuration;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.fasterxml.jackson.databind.node.TextNode;
import com.fasterxml.jackson.dataformat.yaml.YAMLFactory;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;
import java.util.Map;

@Component
public class SecretMaskingService {
    public static final String MASK = "********************";

    private final ObjectMapper jsonMapper;
    private final ObjectMapper yamlMapper;

    public SecretMaskingService(ObjectMapper jsonMapper) {
        this.jsonMapper = jsonMapper;
        this.yamlMapper = new ObjectMapper(new YAMLFactory());
    }

    public JsonNode mask(JsonNode value) {
        if (value == null || value.isNull()) {
            return value;
        }

        if (value instanceof ObjectNode objectNode) {
            ObjectNode masked = jsonMapper.createObjectNode();
            Iterator<Map.Entry<String, JsonNode>> fields = objectNode.fields();
            while (fields.hasNext()) {
                Map.Entry<String, JsonNode> field = fields.next();
                masked.set(field.getKey(), maskField(field.getKey(), field.getValue()));
            }
            return masked;
        }

        if (value instanceof ArrayNode arrayNode) {
            ArrayNode masked = jsonMapper.createArrayNode();
            arrayNode.forEach(item -> masked.add(mask(item)));
            return masked;
        }

        return value.deepCopy();
    }

    public JsonNode maskValueForKey(String key, JsonNode value) {
        return maskField(key, value);
    }

    public String maskRawContent(ConfigurationFormat format, JsonNode parsedContent) {
        JsonNode masked = mask(parsedContent);
        try {
            return switch (format) {
                case json -> jsonMapper.writerWithDefaultPrettyPrinter().writeValueAsString(masked);
                case yaml -> yamlMapper.writeValueAsString(masked);
                case properties -> toProperties(masked);
            };
        } catch (JsonProcessingException exception) {
            throw new IllegalStateException("Unable to serialize masked configuration content", exception);
        }
    }

    private JsonNode maskField(String key, JsonNode value) {
        if (isSensitiveKey(key)) {
            return TextNode.valueOf(MASK);
        }

        return mask(value);
    }

    public boolean isSensitiveKey(String key) {
        if (key == null) {
            return false;
        }
        String normalized = key.toLowerCase();
        return normalized.contains("secret")
                || normalized.contains("password")
                || normalized.contains("token")
                || normalized.contains("apikey")
                || normalized.contains("api_key")
                || normalized.contains("api-key")
                || normalized.contains("privatekey")
                || normalized.contains("private_key")
                || normalized.contains("private-key")
                || normalized.contains("credential");
    }

    private String toProperties(JsonNode value) {
        List<String> lines = new ArrayList<>();
        flattenProperties(value, "", lines);
        return String.join("\n", lines) + "\n";
    }

    private void flattenProperties(JsonNode value, String path, List<String> lines) {
        if (value == null || value.isNull()) {
            lines.add(path + "=");
            return;
        }

        if (value.isObject()) {
            value.fields().forEachRemaining(field -> {
                String childPath = path.isBlank() ? field.getKey() : path + "." + field.getKey();
                flattenProperties(field.getValue(), childPath, lines);
            });
            return;
        }

        if (value.isArray()) {
            for (int index = 0; index < value.size(); index++) {
                flattenProperties(value.get(index), path + "[" + index + "]", lines);
            }
            return;
        }

        lines.add(path + "=" + value.asText());
    }
}
