package com.cloudnative.configuration.dto;

import java.util.List;
import java.util.UUID;

public record TemplateKeyConsistencyResponse(
        boolean consistent,
        UUID baselineTemplateId,
        String baselineTemplateName,
        List<String> missingKeys,
        List<String> extraKeys
) {
    public static TemplateKeyConsistencyResponse noWarning() {
        return new TemplateKeyConsistencyResponse(true, null, null, List.of(), List.of());
    }
}
