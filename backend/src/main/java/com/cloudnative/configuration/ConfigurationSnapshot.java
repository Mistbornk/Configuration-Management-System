package com.cloudnative.configuration;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(name = "configuration_snapshots")
public class ConfigurationSnapshot {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "configuration_id", nullable = false)
    private UUID configurationId;

    @Column(nullable = false)
    private Integer version;

    @Column(name = "session_id")
    private UUID sessionId;

    @Column(name = "raw_content", nullable = false, columnDefinition = "text")
    private String rawContent;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "parsed_content", nullable = false, columnDefinition = "jsonb")
    private JsonNode parsedContent;

    @Column(name = "created_by")
    private UUID createdBy;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    protected ConfigurationSnapshot() {
    }

    public ConfigurationSnapshot(
            UUID configurationId,
            Integer version,
            UUID sessionId,
            String rawContent,
            JsonNode parsedContent,
            UUID createdBy
    ) {
        this.configurationId = configurationId;
        this.version = version;
        this.sessionId = sessionId;
        this.rawContent = rawContent;
        this.parsedContent = parsedContent;
        this.createdBy = createdBy;
    }

    public UUID getId() {
        return id;
    }

    public UUID getConfigurationId() {
        return configurationId;
    }

    public Integer getVersion() {
        return version;
    }

    public UUID getSessionId() {
        return sessionId;
    }

    public String getRawContent() {
        return rawContent;
    }

    public JsonNode getParsedContent() {
        return parsedContent;
    }

    public UUID getCreatedBy() {
        return createdBy;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }
}
