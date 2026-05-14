package com.cloudnative.versioning.dto;

import java.util.UUID;

public record RollbackResponse(UUID newSessionId) {
}
