package com.cloudnative.versioning;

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
@Table(name = "change_sessions")
public class ChangeSession {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private ChangeSessionType type;

    @Column(name = "actor_id")
    private UUID actorId;

    @Column(name = "cr_id")
    private UUID crId;

    @Column(columnDefinition = "text")
    private String title;

    @Column(columnDefinition = "text")
    private String notes;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    protected ChangeSession() {
    }

    public ChangeSession(ChangeSessionType type, UUID actorId, UUID crId, String title, String notes) {
        this.type = type;
        this.actorId = actorId;
        this.crId = crId;
        this.title = title;
        this.notes = notes;
    }

    public UUID getId() {
        return id;
    }

    public ChangeSessionType getType() {
        return type;
    }

    public UUID getActorId() {
        return actorId;
    }

    public UUID getCrId() {
        return crId;
    }

    public String getTitle() {
        return title;
    }

    public String getNotes() {
        return notes;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }
}
