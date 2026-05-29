package com.cloudnative.exporting;

import com.cloudnative.project.ProjectCompositionService;
import com.cloudnative.project.dto.OverrideResponse;
import com.cloudnative.project.dto.ProjectConfigSectionResponse;
import com.cloudnative.project.dto.ProjectScopeConfigResponse;
import com.cloudnative.project.dto.ProjectScopeResponse;
import com.cloudnative.exporting.dto.ExportPreviewResponse;
import com.cloudnative.exporting.dto.ExportRequest;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.JsonNodeFactory;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.fasterxml.jackson.dataformat.yaml.YAMLFactory;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;
import java.util.Map;

@Service
public class ConfigurationExportService {
    private static final String MASK = "********************";

    private final ProjectCompositionService projectCompositionService;
    private final ObjectMapper jsonMapper;
    private final ObjectMapper yamlMapper;

    public ConfigurationExportService(ProjectCompositionService projectCompositionService, ObjectMapper jsonMapper) {
        this.projectCompositionService = projectCompositionService;
        this.jsonMapper = jsonMapper;
        this.yamlMapper = new ObjectMapper(new YAMLFactory());
    }

    public ExportPreviewResponse preview(ExportRequest request) {
        ExportFormat format = request.format() == null ? ExportFormat.yaml : request.format();
        ProjectScopeConfigResponse scopeConfig =
                projectCompositionService.findScopeConfig(request.projectId(), request.scopeId());
        ObjectNode exportData = buildExportData(scopeConfig);
        String content = serialize(scopeConfig, exportData, format);

        return new ExportPreviewResponse(
                scopeConfig.projectId(),
                scopeConfig.projectCode(),
                scopeConfig.projectName(),
                scopeConfig.scope(),
                format,
                buildFilename(scopeConfig, format),
                content,
                countLeafValues(exportData),
                countActiveOverrides(scopeConfig),
                true,
                Instant.now()
        );
    }

    private ObjectNode buildExportData(ProjectScopeConfigResponse scopeConfig) {
        ObjectNode root = jsonMapper.createObjectNode();
        for (ProjectConfigSectionResponse section : scopeConfig.sections()) {
            String sectionKey = section.templateType() == null || section.templateType().code() == null
                    ? section.templateName()
                    : section.templateType().code();
            JsonNode effectiveContent = applyOverrides(section);
            root.set(sectionKey, effectiveContent);
        }
        return root;
    }

    private JsonNode applyOverrides(ProjectConfigSectionResponse section) {
        JsonNode base = section.parsedContent() == null
                ? JsonNodeFactory.instance.objectNode()
                : section.parsedContent().deepCopy();

        for (OverrideResponse override : section.overrides()) {
            if (override.isDeleted()) {
                continue;
            }
            if (override.templateId() != null && !override.templateId().equals(section.templateId())) {
                continue;
            }
            setPathValue(base, override.configKey(), override.value());
        }

        return maskSensitiveValues(base, "");
    }

    private void setPathValue(JsonNode root, String path, JsonNode value) {
        List<PathSegment> segments = parsePath(path);
        if (segments.isEmpty()) {
            return;
        }

        JsonNode current = root;
        for (int index = 0; index < segments.size() - 1; index++) {
            PathSegment segment = segments.get(index);
            PathSegment nextSegment = segments.get(index + 1);
            JsonNode child = childAt(current, segment);
            if (child == null || child.isNull()) {
                child = nextSegment.arrayIndex() == null
                        ? JsonNodeFactory.instance.objectNode()
                        : JsonNodeFactory.instance.arrayNode();
                setChild(current, segment, child);
            }
            current = child;
        }

        setChild(current, segments.get(segments.size() - 1), value == null ? JsonNodeFactory.instance.nullNode() : value);
    }

    private List<PathSegment> parsePath(String path) {
        if (path == null || path.isBlank()) {
            return List.of();
        }

        List<PathSegment> segments = new ArrayList<>();
        for (String rawSegment : path.replace("[", ".[").split("\\.")) {
            if (rawSegment.isBlank()) {
                continue;
            }
            if (rawSegment.startsWith("[") && rawSegment.endsWith("]")) {
                segments.add(new PathSegment(null, Integer.parseInt(rawSegment.substring(1, rawSegment.length() - 1))));
            } else {
                segments.add(new PathSegment(rawSegment, null));
            }
        }
        return segments;
    }

    private JsonNode childAt(JsonNode node, PathSegment segment) {
        if (segment.arrayIndex() != null) {
            return node.isArray() ? node.get(segment.arrayIndex()) : null;
        }
        return node.get(segment.fieldName());
    }

    private void setChild(JsonNode node, PathSegment segment, JsonNode value) {
        if (segment.arrayIndex() != null && node instanceof ArrayNode arrayNode) {
            while (arrayNode.size() <= segment.arrayIndex()) {
                arrayNode.addNull();
            }
            arrayNode.set(segment.arrayIndex(), value);
            return;
        }
        if (segment.fieldName() != null && node instanceof ObjectNode objectNode) {
            objectNode.set(segment.fieldName(), value);
        }
    }

    private JsonNode maskSensitiveValues(JsonNode value, String key) {
        if (isSensitiveKey(key) && value != null && !value.isContainerNode()) {
            return JsonNodeFactory.instance.textNode(MASK);
        }

        if (value instanceof ObjectNode objectNode) {
            ObjectNode masked = jsonMapper.createObjectNode();
            Iterator<Map.Entry<String, JsonNode>> fields = objectNode.fields();
            while (fields.hasNext()) {
                Map.Entry<String, JsonNode> field = fields.next();
                masked.set(field.getKey(), maskSensitiveValues(field.getValue(), field.getKey()));
            }
            return masked;
        }

        if (value instanceof ArrayNode arrayNode) {
            ArrayNode masked = jsonMapper.createArrayNode();
            arrayNode.forEach(item -> masked.add(maskSensitiveValues(item, key)));
            return masked;
        }

        return value == null ? JsonNodeFactory.instance.nullNode() : value.deepCopy();
    }

    private boolean isSensitiveKey(String key) {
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

    private String serialize(ProjectScopeConfigResponse scopeConfig, JsonNode exportData, ExportFormat format) {
        return switch (format) {
            case json -> writeJson(exportData);
            case yaml -> header(scopeConfig, "#") + "\n\n" + writeYaml(exportData);
            case properties -> header(scopeConfig, "#") + "\n\n" + writeProperties(exportData);
            case env -> header(scopeConfig, "#") + "\n\n" + writeEnv(exportData);
            case toml -> header(scopeConfig, "#") + "\n\n" + writeToml(exportData);
            case ini -> header(scopeConfig, ";") + "\n\n" + writeIni(exportData);
        };
    }

    private String writeJson(JsonNode value) {
        try {
            return jsonMapper.writerWithDefaultPrettyPrinter().writeValueAsString(value) + "\n";
        } catch (JsonProcessingException exception) {
            throw new IllegalStateException("Unable to serialize JSON export", exception);
        }
    }

    private String writeYaml(JsonNode value) {
        try {
            return yamlMapper.writeValueAsString(value);
        } catch (JsonProcessingException exception) {
            throw new IllegalStateException("Unable to serialize YAML export", exception);
        }
    }

    private String writeProperties(JsonNode value) {
        return writeFlattened(value, false, false);
    }

    private String writeEnv(JsonNode value) {
        return writeFlattened(value, true, true);
    }

    private String writeFlattened(JsonNode value, boolean envKeys, boolean quoteUnsafeValues) {
        List<String> lines = new ArrayList<>();
        flatten(value, "", lines, envKeys, quoteUnsafeValues);
        return String.join("\n", lines) + "\n";
    }

    private void flatten(JsonNode value, String path, List<String> lines, boolean envKeys, boolean quoteUnsafeValues) {
        if (value == null || value.isNull()) {
            lines.add(formatKey(path, envKeys) + "=");
            return;
        }
        if (value.isObject()) {
            value.fields().forEachRemaining(field -> {
                String childPath = path.isBlank() ? field.getKey() : path + "." + field.getKey();
                flatten(field.getValue(), childPath, lines, envKeys, quoteUnsafeValues);
            });
            return;
        }
        if (value.isArray()) {
            for (int index = 0; index < value.size(); index++) {
                flatten(value.get(index), path + "[" + index + "]", lines, envKeys, quoteUnsafeValues);
            }
            return;
        }

        String scalar = value.asText();
        lines.add(formatKey(path, envKeys) + "=" + (quoteUnsafeValues ? formatEnvValue(scalar) : scalar));
    }

    private String formatKey(String key, boolean envKey) {
        if (!envKey) {
            return key;
        }
        StringBuilder normalized = new StringBuilder();
        char previous = 0;
        for (int index = 0; index < key.length(); index++) {
            char current = key.charAt(index);
            if (Character.isUpperCase(current) && (Character.isLowerCase(previous) || Character.isDigit(previous))) {
                normalized.append('_');
            }
            normalized.append(Character.isLetterOrDigit(current) ? current : '_');
            previous = current;
        }
        return trim(normalized.toString(), '_').toUpperCase();
    }

    private String formatEnvValue(String value) {
        return value.chars().allMatch(ConfigurationExportService::isSafeEnvValueChar) ? value : jsonQuote(value);
    }

    private static boolean isSafeEnvValueChar(int character) {
        return Character.isLetterOrDigit(character)
                || character == '_'
                || character == '.'
                || character == '/'
                || character == ':'
                || character == '-';
    }

    private String writeToml(JsonNode value) {
        List<String> lines = new ArrayList<>();
        value.fields().forEachRemaining(field -> writeTomlSection(lines, List.of(field.getKey()), field.getValue()));
        return String.join("\n", lines).stripTrailing() + "\n";
    }

    private void writeTomlSection(List<String> lines, List<String> path, JsonNode value) {
        if (!value.isObject()) {
            lines.add(String.join(".", path) + " = " + formatTomlValue(value));
            return;
        }

        List<Map.Entry<String, JsonNode>> children = new ArrayList<>();
        List<Map.Entry<String, JsonNode>> scalars = new ArrayList<>();
        value.fields().forEachRemaining(field -> {
            if (field.getValue().isObject()) {
                children.add(field);
            } else {
                scalars.add(field);
            }
        });

        if (!scalars.isEmpty()) {
            lines.add("[" + String.join(".", path) + "]");
            scalars.forEach(field -> lines.add(field.getKey() + " = " + formatTomlValue(field.getValue())));
            lines.add("");
        }
        children.forEach(field -> writeTomlSection(lines, append(path, field.getKey()), field.getValue()));
    }

    private String formatTomlValue(JsonNode value) {
        if (value == null || value.isNull()) {
            return "\"\"";
        }
        if (value.isNumber() || value.isBoolean()) {
            return value.asText();
        }
        if (value.isArray()) {
            List<String> values = new ArrayList<>();
            value.forEach(item -> values.add(formatTomlValue(item)));
            return "[" + String.join(", ", values) + "]";
        }
        if (value.isObject()) {
            return jsonQuote(value.toString());
        }
        return jsonQuote(value.asText());
    }

    private List<String> append(List<String> values, String next) {
        List<String> copy = new ArrayList<>(values);
        copy.add(next);
        return copy;
    }

    private String writeIni(JsonNode value) {
        List<String> lines = new ArrayList<>();
        value.fields().forEachRemaining(section -> {
            lines.add("[" + section.getKey() + "]");
            List<String> entries = new ArrayList<>();
            flatten(section.getValue(), "", entries, false, false);
            lines.addAll(entries);
            lines.add("");
        });
        return String.join("\n", lines).stripTrailing() + "\n";
    }

    private String header(ProjectScopeConfigResponse scopeConfig, String prefix) {
        ProjectScopeResponse scope = scopeConfig.scope();
        return String.join("\n",
                prefix + " Multi-Project Configuration Export",
                prefix + " Generated from backend-managed effective configuration",
                prefix + " Project: " + scopeConfig.projectName()
                        + " | Site: " + scope.siteName()
                        + " | Env: " + scope.environmentName(),
                prefix + " Secrets: masked"
        );
    }

    private String buildFilename(ProjectScopeConfigResponse scopeConfig, ExportFormat format) {
        ProjectScopeResponse scope = scopeConfig.scope();
        return slug(scopeConfig.projectCode()) + "-"
                + slug(scope.siteCode() == null ? "global" : scope.siteCode()) + "-"
                + slug(scope.environmentCode() == null ? "default" : scope.environmentCode()) + "."
                + format.extension();
    }

    private String slug(String value) {
        String lower = String.valueOf(value).trim().toLowerCase();
        StringBuilder slug = new StringBuilder();
        boolean previousDash = false;
        for (int index = 0; index < lower.length(); index++) {
            char current = lower.charAt(index);
            if (Character.isLetterOrDigit(current)) {
                slug.append(current);
                previousDash = false;
            } else if (!previousDash) {
                slug.append('-');
                previousDash = true;
            }
        }
        return trim(slug.toString(), '-');
    }

    private String trim(String value, char trimChar) {
        int start = 0;
        int end = value.length();
        while (start < end && value.charAt(start) == trimChar) {
            start++;
        }
        while (end > start && value.charAt(end - 1) == trimChar) {
            end--;
        }
        return value.substring(start, end);
    }

    private int countActiveOverrides(ProjectScopeConfigResponse scopeConfig) {
        return scopeConfig.sections().stream()
                .mapToInt(section -> (int) section.overrides().stream().filter(override -> !override.isDeleted()).count())
                .sum();
    }

    private int countLeafValues(JsonNode value) {
        if (value == null || value.isNull()) {
            return 0;
        }
        if (value.isArray()) {
            int count = 0;
            for (JsonNode item : value) {
                count += countLeafValues(item);
            }
            return count;
        }
        if (value.isObject()) {
            int count = 0;
            Iterator<JsonNode> fields = value.elements();
            while (fields.hasNext()) {
                count += countLeafValues(fields.next());
            }
            return count;
        }
        return 1;
    }

    private String jsonQuote(String value) {
        try {
            return jsonMapper.writeValueAsString(value);
        } catch (JsonProcessingException exception) {
            throw new IllegalStateException("Unable to quote scalar value", exception);
        }
    }

    private record PathSegment(String fieldName, Integer arrayIndex) {
    }
}
