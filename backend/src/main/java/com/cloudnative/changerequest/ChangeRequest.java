package com.cloudnative.changerequest;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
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
@Table(name = "change_requests")
public class ChangeRequest {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Enumerated(EnumType.STRING)
    @Column(name = "target_kind", nullable = false, length = 20)
    private ChangeRequestTargetKind targetKind;

    @Column(name = "project_id")
    private UUID projectId;

    @Column(name = "scope_id")
    private UUID scopeId;

    @Column(name = "configuration_id")
    private UUID configurationId;

    @Column(name = "requester_id", nullable = false)
    private UUID requesterId;

    @Column(name = "approver_id")
    private UUID approverId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private ChangeRequestStatus status = ChangeRequestStatus.pending;

    @Column(columnDefinition = "text")
    private String title;

    @Column(columnDefinition = "text")
    private String reason;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "proposed_payload", columnDefinition = "jsonb")
    private JsonNode proposedPayload;

    @Column(name = "session_id")
    private UUID sessionId;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "reviewed_at")
    private LocalDateTime reviewedAt;

    protected ChangeRequest() {
    }

    public ChangeRequest(
            ChangeRequestTargetKind targetKind,
            UUID projectId,
            UUID scopeId,
            UUID configurationId,
            UUID requesterId,
            String title,
            String reason,
            JsonNode proposedPayload
    ) {
        this.targetKind = targetKind;
        this.projectId = projectId;
        this.scopeId = scopeId;
        this.configurationId = configurationId;
        this.requesterId = requesterId;
        this.title = title;
        this.reason = reason;
        this.proposedPayload = proposedPayload;
        this.status = ChangeRequestStatus.pending;
    }

    public void approve(UUID approverId, UUID sessionId) {
        this.status = ChangeRequestStatus.approved;
        this.approverId = approverId;
        this.sessionId = sessionId;
        this.reviewedAt = LocalDateTime.now();
    }

    public void reject(UUID approverId) {
        this.status = ChangeRequestStatus.rejected;
        this.approverId = approverId;
        this.reviewedAt = LocalDateTime.now();
    }

    public UUID getId() {
        return id;
    }

    public ChangeRequestTargetKind getTargetKind() {
        return targetKind;
    }

    public UUID getProjectId() {
        return projectId;
    }

    public UUID getScopeId() {
        return scopeId;
    }

    public UUID getConfigurationId() {
        return configurationId;
    }

    public UUID getRequesterId() {
        return requesterId;
    }

    public UUID getApproverId() {
        return approverId;
    }

    public ChangeRequestStatus getStatus() {
        return status;
    }

    public String getTitle() {
        return title;
    }

    public String getReason() {
        return reason;
    }

    public JsonNode getProposedPayload() {
        return proposedPayload;
    }

    public UUID getSessionId() {
        return sessionId;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public LocalDateTime getReviewedAt() {
        return reviewedAt;
    }
}
