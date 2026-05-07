package com.cloudnative.configuration;

import com.fasterxml.jackson.databind.JsonNode;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;
import java.util.Map;

@Component
public class TemplateKeyPathExtractor {
    public List<String> leafPaths(JsonNode node) {
        List<String> paths = new ArrayList<>();
        collect(node, "", paths);
        return paths;
    }

    private void collect(JsonNode node, String path, List<String> paths) {
        if (node == null || node.isNull()) {
            return;
        }

        if (node.isObject()) {
            Iterator<Map.Entry<String, JsonNode>> fields = node.fields();
            while (fields.hasNext()) {
                Map.Entry<String, JsonNode> field = fields.next();
                String nextPath = path.isBlank() ? field.getKey() : path + "." + field.getKey();
                collect(field.getValue(), nextPath, paths);
            }
            return;
        }

        if (node.isArray()) {
            for (int index = 0; index < node.size(); index++) {
                collect(node.get(index), path + "[" + index + "]", paths);
            }
            return;
        }

        if (!path.isBlank()) {
            paths.add(path);
        }
    }
}
