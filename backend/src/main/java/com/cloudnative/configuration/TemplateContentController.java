package com.cloudnative.configuration;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/templates")
public class TemplateContentController {
    private final ConfigurationContentParser parser;

    public TemplateContentController(ConfigurationContentParser parser) { this.parser = parser; }

    @PostMapping("/parse")
    public Preview parse(@Valid @RequestBody Content request) {
        if (request.format() == ConfigurationFormat.properties) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.BAD_REQUEST, "Template format must be yaml or json");
        }
        JsonNode value = parser.parse(request.format(), request.rawContent());
        return new Preview(request.format(), parser.serialize(request.format(), value), value);
    }

    public record Content(@NotNull ConfigurationFormat format, @NotBlank String rawContent) {}
    public record Preview(ConfigurationFormat format, String rawContent, JsonNode parsedContent) {}
}
