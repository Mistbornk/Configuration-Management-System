package com.cloudnative.project.dto;

import com.cloudnative.identity.role.Environment;
import com.cloudnative.identity.role.Scope;
import com.cloudnative.identity.role.Site;

import java.util.UUID;

public record ProjectScopeResponse(
        UUID id,
        UUID siteId,
        String siteCode,
        String siteName,
        UUID environmentId,
        String environmentCode,
        String environmentName,
        int templateCount
) {
    public static ProjectScopeResponse from(Scope scope, int templateCount) {
        Site site = scope.getSite();
        Environment environment = scope.getEnvironment();

        return new ProjectScopeResponse(
                scope.getId(),
                site == null ? null : site.getId(),
                site == null ? null : site.getSiteCode(),
                site == null ? "Global" : site.getSiteName(),
                environment == null ? null : environment.getId(),
                environment == null ? null : environment.getEnvCode(),
                environment == null ? "Default" : environment.getEnvName(),
                templateCount
        );
    }
}
