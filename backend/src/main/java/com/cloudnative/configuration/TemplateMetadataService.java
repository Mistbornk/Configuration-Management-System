package com.cloudnative.configuration;

import com.cloudnative.configuration.dto.TemplateKeyConsistencyResponse;
import com.cloudnative.configuration.dto.TemplateResponse;
import org.springframework.stereotype.Service;

import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

@Service
public class TemplateMetadataService {
    private final ConfigurationRepository configurationRepository;
    private final TemplateKeyPathExtractor keyPathExtractor;

    public TemplateMetadataService(
            ConfigurationRepository configurationRepository,
            TemplateKeyPathExtractor keyPathExtractor
    ) {
        this.configurationRepository = configurationRepository;
        this.keyPathExtractor = keyPathExtractor;
    }

    public TemplateResponse describe(Configuration template) {
        List<String> keyPaths = keyPathExtractor.leafPaths(template.getParsedContent());
        return TemplateResponse.from(template, keyPaths, keyConsistency(template, keyPaths));
    }

    private TemplateKeyConsistencyResponse keyConsistency(Configuration template, List<String> keyPaths) {
        TemplateType templateType = template.getTemplateType();
        if (templateType == null) {
            return TemplateKeyConsistencyResponse.noWarning();
        }

        Configuration baseline = configurationRepository
                .findFirstByKindAndTemplateType_IdAndStatusAndDeletedAtIsNullOrderByCreatedAtAsc(
                        ConfigurationKind.template,
                        templateType.getId(),
                        ConfigurationStatus.active
                )
                .or(() -> configurationRepository.findFirstByKindAndTemplateType_IdAndDeletedAtIsNullOrderByCreatedAtAsc(
                        ConfigurationKind.template,
                        templateType.getId()
                ))
                .orElse(null);

        if (baseline == null) {
            return TemplateKeyConsistencyResponse.noWarning();
        }

        Set<String> baselineKeys = new LinkedHashSet<>(keyPathExtractor.leafPaths(baseline.getParsedContent()));
        Set<String> currentKeys = new LinkedHashSet<>(keyPaths);

        List<String> missingKeys = baselineKeys.stream()
                .filter(key -> !currentKeys.contains(key))
                .toList();
        List<String> extraKeys = currentKeys.stream()
                .filter(key -> !baselineKeys.contains(key))
                .toList();

        return new TemplateKeyConsistencyResponse(
                missingKeys.isEmpty() && extraKeys.isEmpty(),
                baseline.getId(),
                baseline.getName(),
                missingKeys,
                extraKeys
        );
    }
}
