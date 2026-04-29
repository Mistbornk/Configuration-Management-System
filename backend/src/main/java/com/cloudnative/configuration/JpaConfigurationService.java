package com.cloudnative.configuration;

import com.cloudnative.configuration.dto.ConfigurationCreateRequest;
import com.cloudnative.configuration.dto.ConfigurationUpdateRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.UUID;

import static org.springframework.http.HttpStatus.NOT_FOUND;

@Service
public class JpaConfigurationService implements ConfigurationService {
    private final ConfigurationRepository configurationRepository;
    private final ConfigurationContentParser configurationContentParser;

    public JpaConfigurationService(
            ConfigurationRepository configurationRepository,
            ConfigurationContentParser configurationContentParser
    ) {
        this.configurationRepository = configurationRepository;
        this.configurationContentParser = configurationContentParser;
    }

    @Override
    @Transactional
    public Configuration create(ConfigurationCreateRequest request) {
        Configuration configuration = new Configuration(
                request.name(),
                request.format(),
                request.rawContent(),
                configurationContentParser.parse(request.format(), request.rawContent()),
                request.status(),
                request.createdBy()
        );

        return configurationRepository.save(configuration);
    }

    @Override
    @Transactional(readOnly = true)
    public List<Configuration> findAll() {
        return configurationRepository.findAll();
    }

    @Override
    @Transactional(readOnly = true)
    public Configuration findById(UUID id) {
        return configurationRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Configuration not found"));
    }

    @Override
    @Transactional
    public Configuration update(UUID id, ConfigurationUpdateRequest request) {
        Configuration configuration = findById(id);
        configuration.update(
                request.name(),
                request.format(),
                request.rawContent(),
                configurationContentParser.parse(request.format(), request.rawContent()),
                request.status()
        );

        return configuration;
    }

    @Override
    @Transactional
    public Configuration archive(UUID id) {
        Configuration configuration = findById(id);
        configuration.archive();
        return configuration;
    }
}
