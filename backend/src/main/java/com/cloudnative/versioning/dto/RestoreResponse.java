package com.cloudnative.versioning.dto;

import java.util.UUID;

public record RestoreResponse(UUID newSessionId, boolean changed, String message) {
}
