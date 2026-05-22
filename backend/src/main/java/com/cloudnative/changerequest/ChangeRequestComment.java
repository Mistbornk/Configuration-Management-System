package com.cloudnative.changerequest;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(name = "change_request_comments")
public class ChangeRequestComment {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "change_request_id", nullable = false)
    private UUID changeRequestId;

    @Column(name = "author_id")
    private UUID authorId;

    @Enumerated(EnumType.STRING)
    @Column(name = "event_type", nullable = false, length = 20)
    private ChangeRequestCommentType eventType;

    @Column(columnDefinition = "text")
    private String body;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    protected ChangeRequestComment() {
    }

    public ChangeRequestComment(
            UUID changeRequestId,
            UUID authorId,
            ChangeRequestCommentType eventType,
            String body
    ) {
        this.changeRequestId = changeRequestId;
        this.authorId = authorId;
        this.eventType = eventType;
        this.body = body;
    }

    public UUID getId() {
        return id;
    }

    public UUID getChangeRequestId() {
        return changeRequestId;
    }

    public UUID getAuthorId() {
        return authorId;
    }

    public ChangeRequestCommentType getEventType() {
        return eventType;
    }

    public String getBody() {
        return body;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }
}
