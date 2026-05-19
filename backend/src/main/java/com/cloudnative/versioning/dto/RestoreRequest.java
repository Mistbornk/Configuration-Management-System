package com.cloudnative.versioning.dto;

import com.cloudnative.versioning.RestoreTarget;

public record RestoreRequest(RestoreTarget target, String notes) {
}
