package com.cloudnative.project.dto;

import com.cloudnative.identity.role.Environment;

import java.util.UUID;

public record EnvironmentResponse(UUID id, String envCode, String envName) {
    public static EnvironmentResponse from(Environment environment) {
        return new EnvironmentResponse(environment.getId(), environment.getEnvCode(), environment.getEnvName());
    }
}
