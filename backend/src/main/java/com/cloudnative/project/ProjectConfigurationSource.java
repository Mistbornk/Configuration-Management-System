package com.cloudnative.project;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(name = "project_configuration_sources")
public class ProjectConfigurationSource {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "project_id", nullable = false)
    private UUID projectId;

    @Column(name = "scope_id", nullable = false)
    private UUID scopeId;

    @Column(name = "template_config_id", nullable = false)
    private UUID templateConfigId;

    @Column(nullable = false)
    private Integer priority = 100;

    @Column(nullable = false)
    private Boolean enabled = true;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    protected ProjectConfigurationSource() {
    }

    public ProjectConfigurationSource(UUID projectId, UUID scopeId, UUID templateConfigId, Integer priority) {
        this.projectId = projectId;
        this.scopeId = scopeId;
        this.templateConfigId = templateConfigId;
        this.priority = priority;
        this.enabled = true;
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

    public Integer getPriority() {
        return priority;
    }

    public Boolean getEnabled() {
        return enabled;
    }
}
