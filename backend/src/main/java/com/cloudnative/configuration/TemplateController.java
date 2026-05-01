package com.cloudnative.configuration;

import com.cloudnative.configuration.dto.ConfigurationResponse;
import com.cloudnative.configuration.dto.TemplateCreateRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/templates")
public class TemplateController {
    private final ConfigurationService configurationService;

    public TemplateController(ConfigurationService configurationService) {
        this.configurationService = configurationService;
    }

    @PostMapping
    public ResponseEntity<ConfigurationResponse> create(@Valid @RequestBody TemplateCreateRequest request) {
        ConfigurationResponse response = ConfigurationResponse.from(configurationService.createTemplate(request));
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @GetMapping
    public List<ConfigurationResponse> findAll() {
        return configurationService.findTemplates().stream()
                .map(ConfigurationResponse::from)
                .toList();
    }

    @GetMapping("/{id}")
    public ConfigurationResponse findById(@PathVariable UUID id) {
        return ConfigurationResponse.from(configurationService.findTemplateById(id));
    }
}
