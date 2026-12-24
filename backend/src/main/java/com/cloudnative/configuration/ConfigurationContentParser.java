package com.cloudnative.configuration;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.fasterxml.jackson.dataformat.yaml.YAMLFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.io.StringReader;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashSet;
import java.util.List;
import java.util.Properties;
import java.util.Set;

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
        if (proposed != null && isMask(proposed)) {
            if (previous == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Enter the real value for masked fields; a masked placeholder cannot be saved");
            return previous.deepCopy();
        }
        if (proposed instanceof ObjectNode object) {
            object.properties().forEach(entry -> object.set(entry.getKey(), preserveSecrets(entry.getValue(),
                    previous == null ? null : previous.get(entry.getKey()))));
        } else if (proposed instanceof ArrayNode array) {
            preserveArraySecrets(array, previous);
        }
        return proposed;
    }

    /**
     * List items have no stable identity: they can be removed, added or moved while their secrets are
     * hidden. Each masked item is matched to the earlier item it came from, and rejected when that is
     * ambiguous, because restoring by position could give one item another item's secret.
     */
    private void preserveArraySecrets(ArrayNode proposed, JsonNode previous) {
        if (!containsMask(proposed)) {
            return;
        }
        List<JsonNode> earlier = new ArrayList<>();
        if (previous != null && previous.isArray()) {
            previous.forEach(earlier::add);
        }

        int[] sources = new int[proposed.size()];
        Arrays.fill(sources, -1);
        boolean sameLength = proposed.size() == earlier.size();
        Set<Integer> claimed = new HashSet<>();
        for (int i = 0; i < proposed.size(); i++) {
            sources[i] = findUnchangedItem(proposed.get(i), i, earlier, sameLength);
            if (sources[i] >= 0) {
                claimed.add(sources[i]);
            }
        }

        for (int i = 0; i < proposed.size(); i++) {
            JsonNode item = proposed.get(i);
            if (!containsMask(item)) {
                continue;
            }
            int source = sources[i] >= 0 ? sources[i] : findEditedItem(item, i, earlier, claimed, sameLength);
            if (source < 0) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "Cannot tell which list item a masked value belongs to; enter the secret again for changed items");
            }
            proposed.set(i, preserveSecrets(item, earlier.get(source)));
        }
    }

    /** Finds the earlier item that equals this one apart from its masked values. */
    private int findUnchangedItem(JsonNode item, int index, List<JsonNode> earlier, boolean sameLength) {
        if (sameLength && matchesExceptMasks(item, earlier.get(index))) {
            return index;
        }
        int match = -1;
        for (int j = 0; j < earlier.size(); j++) {
            if (!matchesExceptMasks(item, earlier.get(j))) {
                continue;
            }
            if (match >= 0 && !earlier.get(match).equals(earlier.get(j))) {
                return -1;
            }
            match = match < 0 ? j : match;
        }
        return match;
    }

    /** An item edited in place keeps its position and resembles its own earlier version the most. */
    private int findEditedItem(
            JsonNode item, int index, List<JsonNode> earlier, Set<Integer> claimed, boolean sameLength) {
        if (!sameLength || claimed.contains(index)) {
            return -1;
        }
        int own = commonValues(item, earlier.get(index));
        for (int j = 0; j < earlier.size(); j++) {
            if (j != index && !claimed.contains(j) && commonValues(item, earlier.get(j)) >= own) {
                return -1;
            }
        }
        return index;
    }

    private boolean matchesExceptMasks(JsonNode proposed, JsonNode previous) {
        if (previous == null) {
            return false;
        }
        if (isMask(proposed)) {
            return true;
        }
        if (proposed.isObject() && previous.isObject()) {
            return proposed.size() == previous.size() && proposed.properties().stream()
                    .allMatch(entry -> matchesExceptMasks(entry.getValue(), previous.get(entry.getKey())));
        }
        if (proposed.isArray() && previous.isArray()) {
            if (proposed.size() != previous.size()) {
                return false;
            }
            for (int i = 0; i < proposed.size(); i++) {
                if (!matchesExceptMasks(proposed.get(i), previous.get(i))) {
                    return false;
                }
            }
            return true;
        }
        return proposed.equals(previous);
    }

    private int commonValues(JsonNode proposed, JsonNode previous) {
        if (previous == null) {
            return 0;
        }
        if (proposed.isObject()) {
            return proposed.properties().stream()
                    .mapToInt(entry -> commonValues(entry.getValue(), previous.get(entry.getKey()))).sum();
        }
        if (proposed.isArray()) {
            int common = 0;
            for (int i = 0; i < proposed.size(); i++) {
                common += commonValues(proposed.get(i), previous.get(i));
            }
            return common;
        }
        return proposed.equals(previous) ? 1 : 0;
    }

    /** True when the content still holds a placeholder instead of a real secret. */
    public static boolean containsMask(JsonNode value) {
        if (value == null) {
            return false;
        }
        if (isMask(value)) {
            return true;
        }
        for (JsonNode child : value) {
            if (containsMask(child)) {
                return true;
            }
        }
        return false;
    }

    private static boolean isMask(JsonNode value) {
        return value.isTextual() && SecretMaskingService.MASK.equals(value.asText());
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
