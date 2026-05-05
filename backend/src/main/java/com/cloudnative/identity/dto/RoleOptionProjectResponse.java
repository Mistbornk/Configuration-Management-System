package com.cloudnative.identity.dto;

import com.cloudnative.identity.role.Project;

import java.util.UUID;

public record RoleOptionProjectResponse(
        UUID id,
        String projectCode,
        String projectName
) {
    public static RoleOptionProjectResponse from(Project project) {
        return new RoleOptionProjectResponse(
                project.getId(),
                project.getProjectCode(),
                project.getProjectName()
        );
    }
}
