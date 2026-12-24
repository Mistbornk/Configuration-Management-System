package com.cloudnative.project;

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
@Table(name = "configuration_overrides")
public class ConfigurationOverride {
    @jakarta.persistence.Version
    @Column(name = "lock_version", nullable = false)
    private long lockVersion;
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "project_id", nullable = false)
    private UUID projectId;

    @Column(name = "scope_id", nullable = false)
    private UUID scopeId;

    @Column(name = "template_config_id", nullable = false)
    private UUID templateConfigId;

    @Column(name = "config_key", nullable = false, length = 255)
    private String configKey;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "value", columnDefinition = "jsonb")
    private JsonNode value;

    @Column(name = "is_deleted", nullable = false)
    private boolean isDeleted = false;

    @Column(name = "created_by")
    private UUID createdBy;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    protected ConfigurationOverride() {
    }

    public ConfigurationOverride(
            UUID projectId,
            UUID scopeId,
            UUID templateConfigId,
            String configKey,
            JsonNode value,
            UUID createdBy
    ) {
        this.projectId = projectId;
        this.scopeId = scopeId;
        this.templateConfigId = templateConfigId;
        this.configKey = configKey;
        this.value = value;
        this.isDeleted = false;
        this.createdBy = createdBy;
    }

    public void setValue(JsonNode value) {
        this.value = value;
        this.isDeleted = false;
    }

    public void markDeleted() {
        this.value = null;
        this.isDeleted = true;
    }

    public UUID getId() {
        return id;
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

    public JsonNode getValue() {
        return value;
    }

    public boolean isDeleted() {
        return isDeleted;
    }

    public UUID getCreatedBy() {
        return createdBy;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }
}
