package com.cloudnative.configuration;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.fasterxml.jackson.dataformat.yaml.YAMLFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.io.StringReader;
import java.util.Properties;

@Component
public class ConfigurationContentParser {
    private final ObjectMapper jsonMapper;
    private final ObjectMapper yamlMapper;

    public ConfigurationContentParser(ObjectMapper jsonMapper) {
        this.jsonMapper = jsonMapper;
        this.yamlMapper = new ObjectMapper(new YAMLFactory());
    }

    public JsonNode parse(ConfigurationFormat format, String rawContent) {
        try {
            return switch (format) {
                case json -> jsonMapper.readTree(rawContent);
                case yaml -> yamlMapper.readTree(rawContent);
                case properties -> parseProperties(rawContent);
            };
        } catch (IOException exception) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "rawContent is not valid " + format,
                    exception
            );
        }
    }

    public String serialize(ConfigurationFormat format, JsonNode content) {
        try {
            if (format == ConfigurationFormat.properties) {
                Properties properties = new Properties();
                flattenProperties(content, "", properties);
                var writer = new java.io.StringWriter();
                properties.store(writer, null);
                return writer.toString();
            }
            return (format == ConfigurationFormat.yaml ? yamlMapper : jsonMapper)
                    .writerWithDefaultPrettyPrinter().writeValueAsString(content);
        } catch (IOException exception) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cannot serialize template", exception);
        }
    }

    private void flattenProperties(JsonNode content, String path, Properties properties) {
        if (content.isObject()) {
            content.fields().forEachRemaining(entry -> flattenProperties(entry.getValue(),
                    path.isEmpty() ? entry.getKey() : path + "." + entry.getKey(), properties));
        } else {
            properties.setProperty(path, content.asText());
        }
    }

    /** Masked fields round-trip unchanged when a writer edits a template. */
    public JsonNode preserveSecrets(JsonNode proposed, JsonNode previous) {
        if (proposed != null && proposed.isTextual() && SecretMaskingService.MASK.equals(proposed.asText())) {
            if (previous == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A masked value needs an existing value");
            return previous.deepCopy();
        }
        if (proposed instanceof ObjectNode object) {
            object.properties().forEach(entry -> object.set(entry.getKey(), preserveSecrets(entry.getValue(),
                    previous == null ? null : previous.get(entry.getKey()))));
        } else if (proposed instanceof com.fasterxml.jackson.databind.node.ArrayNode array) {
            for (int i = 0; i < array.size(); i++) array.set(i, preserveSecrets(array.get(i), previous == null ? null : previous.get(i)));
        }
        return proposed;
    }

    private JsonNode parseProperties(String rawContent) throws IOException {
        Properties properties = new Properties();
        properties.load(new StringReader(rawContent));

        ObjectNode root = jsonMapper.createObjectNode();
        for (String propertyName : properties.stringPropertyNames()) {
            writeProperty(root, propertyName, properties.getProperty(propertyName));
        }

        return root;
    }

    private void writeProperty(ObjectNode root, String propertyName, String value) {
        String[] segments = propertyName.split("\\.");
        ObjectNode current = root;

        for (int index = 0; index < segments.length - 1; index++) {
            String segment = segments[index];
            JsonNode child = current.get(segment);
            ObjectNode childObject;

            if (child instanceof ObjectNode existingObject) {
                childObject = existingObject;
            } else {
                childObject = jsonMapper.createObjectNode();
                current.set(segment, childObject);
            }

            current = childObject;
        }

        current.put(segments[segments.length - 1], value);
    }
}
