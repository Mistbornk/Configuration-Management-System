package com.cloudnative.identity.dto;

import jakarta.validation.Valid;

import java.util.List;

public record UpdateRolesRequest(
        List<@Valid RoleSelectionRequest> roleSelections
) {
}
