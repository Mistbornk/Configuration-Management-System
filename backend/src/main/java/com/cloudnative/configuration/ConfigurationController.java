package com.cloudnative.configuration;

import com.cloudnative.configuration.dto.ConfigurationCreateRequest;
import com.cloudnative.configuration.dto.ConfigurationResponse;
import com.cloudnative.configuration.dto.ConfigurationUpdateRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/configurations")
public class ConfigurationController {
    private final ConfigurationService configurationService;

    public ConfigurationController(ConfigurationService configurationService) {
        this.configurationService = configurationService;
    }

    @PostMapping
    public ResponseEntity<ConfigurationResponse> create(@Valid @RequestBody ConfigurationCreateRequest request) {
        ConfigurationResponse response = ConfigurationResponse.from(configurationService.create(request));
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @GetMapping
    public List<ConfigurationResponse> findAll() {
        return configurationService.findAll().stream()
                .map(ConfigurationResponse::from)
                .toList();
    }

    @GetMapping("/{id}")
    public ConfigurationResponse findById(@PathVariable UUID id) {
        return ConfigurationResponse.from(configurationService.findById(id));
    }

    @PutMapping("/{id}")
    public ConfigurationResponse update(
            @PathVariable UUID id,
            @Valid @RequestBody ConfigurationUpdateRequest request
    ) {
        return ConfigurationResponse.from(configurationService.update(id, request));
    }

    @DeleteMapping("/{id}")
    public ConfigurationResponse archive(@PathVariable UUID id) {
        return ConfigurationResponse.from(configurationService.archive(id));
    }
}
