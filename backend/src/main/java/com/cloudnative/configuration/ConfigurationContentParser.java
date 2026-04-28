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
