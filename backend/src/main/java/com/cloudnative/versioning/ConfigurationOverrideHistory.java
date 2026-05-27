package com.cloudnative.versioning;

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
@Table(name = "configuration_override_history")
public class ConfigurationOverrideHistory {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "session_id", nullable = false)
    private UUID sessionId;

    @Column(name = "project_id", nullable = false)
    private UUID projectId;

    @Column(name = "scope_id", nullable = false)
    private UUID scopeId;

    @Column(name = "template_config_id")
    private UUID templateConfigId;

    @Column(name = "config_key", nullable = false, length = 255)
    private String configKey;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "before_value", columnDefinition = "jsonb")
    private JsonNode beforeValue;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "after_value", columnDefinition = "jsonb")
    private JsonNode afterValue;

    @Column(name = "before_deleted", nullable = false)
    private boolean beforeDeleted = false;

    @Column(name = "after_deleted", nullable = false)
    private boolean afterDeleted = false;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    protected ConfigurationOverrideHistory() {
    }

    public ConfigurationOverrideHistory(
            UUID sessionId,
            UUID projectId,
            UUID scopeId,
            UUID templateConfigId,
            String configKey,
            JsonNode beforeValue,
            JsonNode afterValue,
            boolean beforeDeleted,
            boolean afterDeleted
    ) {
        this.sessionId = sessionId;
        this.projectId = projectId;
        this.scopeId = scopeId;
        this.templateConfigId = templateConfigId;
        this.configKey = configKey;
        this.beforeValue = beforeValue;
        this.afterValue = afterValue;
        this.beforeDeleted = beforeDeleted;
        this.afterDeleted = afterDeleted;
    }

    public UUID getId() {
        return id;
    }

    public UUID getSessionId() {
        return sessionId;
    }

    public UUID getProjectId() {
        return projectId;
    }

    public UUID getScopeId() {
        return scopeId;
    }

    public UUID getTemplateConfigId() {
        return templateConfigId;
    }

    public String getConfigKey() {
        return configKey;
    }

    public JsonNode getBeforeValue() {
        return beforeValue;
    }

    public JsonNode getAfterValue() {
        return afterValue;
    }

    public boolean isBeforeDeleted() {
        return beforeDeleted;
    }

    public boolean isAfterDeleted() {
        return afterDeleted;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }
}
