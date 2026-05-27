package com.cloudnative.exporting;

import com.fasterxml.jackson.annotation.JsonCreator;

import java.util.Arrays;

public enum ExportFormat {
    yaml("yaml", "text/plain;charset=utf-8"),
    json("json", "application/json;charset=utf-8"),
    properties("properties", "text/plain;charset=utf-8"),
    env("env", "text/plain;charset=utf-8"),
    toml("toml", "text/plain;charset=utf-8"),
    ini("ini", "text/plain;charset=utf-8");

    private final String extension;
    private final String mediaType;

    ExportFormat(String extension, String mediaType) {
        this.extension = extension;
        this.mediaType = mediaType;
    }

    public String extension() {
        return extension;
    }

    public String mediaType() {
        return mediaType;
    }

    @JsonCreator
    public static ExportFormat from(String value) {
        if (value == null || value.isBlank()) {
            return yaml;
        }

        String normalized = value.trim().toLowerCase();
        return Arrays.stream(values())
                .filter(format -> format.name().equals(normalized))
                .findFirst()
                .orElseThrow(() -> new IllegalArgumentException("Unsupported export format: " + value));
    }
}
