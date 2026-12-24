package com.cloudnative.configuration;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.annotations.UpdateTimestamp;
import org.hibernate.type.SqlTypes;

import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(name = "configurations")
public class Configuration {
    @jakarta.persistence.Version
    @Column(name = "lock_version", nullable = false)
    private long lockVersion;
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false)
    private String name;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private ConfigurationFormat format;

    @Column(name = "raw_content", nullable = false, columnDefinition = "text")
    private String rawContent;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "parsed_content", nullable = false, columnDefinition = "jsonb")
    private JsonNode parsedContent;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private ConfigurationKind kind = ConfigurationKind.configuration;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "template_type_id")
    private TemplateType templateType;

    @Column(nullable = false)
    private Integer version = 1;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private ConfigurationStatus status;

    @Column(name = "created_by")
    private UUID createdBy;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @Column(name = "deleted_at")
    private LocalDateTime deletedAt;

    protected Configuration() {
    }

    public Configuration(
            String name,
            ConfigurationFormat format,
            String rawContent,
            JsonNode parsedContent,
            ConfigurationKind kind,
            ConfigurationStatus status,
            UUID createdBy
    ) {
        this.name = name;
        this.format = format;
        this.rawContent = rawContent;
        this.parsedContent = parsedContent;
        this.kind = kind;
        this.status = status;
        this.createdBy = createdBy;
    }

    public Configuration(
            String name,
            ConfigurationFormat format,
            String rawContent,
            JsonNode parsedContent,
            ConfigurationKind kind,
            TemplateType templateType,
            ConfigurationStatus status,
            UUID createdBy
    ) {
        this(name, format, rawContent, parsedContent, kind, status, createdBy);
        this.templateType = templateType;
    }

    public void update(
            String name,
            ConfigurationFormat format,
            String rawContent,
            JsonNode parsedContent,
            ConfigurationStatus status
    ) {
        this.name = name;
        this.format = format;
        this.rawContent = rawContent;
        this.parsedContent = parsedContent;
        this.status = status;
    }

    public void updateTemplate(
            String name,
            ConfigurationFormat format,
            String rawContent,
            JsonNode parsedContent,
            TemplateType templateType,
            ConfigurationStatus status
    ) {
        update(name, format, rawContent, parsedContent, status);
        this.templateType = templateType;
    }

    public void restoreTemplateContent(String rawContent, JsonNode parsedContent) {
        this.rawContent = rawContent;
        this.parsedContent = parsedContent;
        this.deletedAt = null;
    }

    public void archive() {
        this.status = ConfigurationStatus.archived;
    }

    public void markDeleted() {
        this.deletedAt = LocalDateTime.now();
    }

    public boolean isDeleted() {
        return deletedAt != null;
    }

    public void bumpVersion() {
        this.version = this.version + 1;
    }

    public UUID getId() {
        return id;
    }

    public String getName() {
        return name;
    }

    public ConfigurationFormat getFormat() {
        return format;
    }

    public String getRawContent() {
        return rawContent;
    }

    public JsonNode getParsedContent() {
        return parsedContent;
    }

    public ConfigurationKind getKind() {
        return kind;
    }

    public TemplateType getTemplateType() {
        return templateType;
    }

    public Integer getVersion() {
        return version;
    }

    public ConfigurationStatus getStatus() {
        return status;
    }

    public UUID getCreatedBy() {
        return createdBy;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public LocalDateTime getUpdatedAt() {
        return updatedAt;
    }

    public LocalDateTime getDeletedAt() {
        return deletedAt;
    }
}
