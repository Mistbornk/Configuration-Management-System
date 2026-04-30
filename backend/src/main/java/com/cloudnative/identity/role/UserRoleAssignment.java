package com.cloudnative.identity.role;

import com.cloudnative.identity.user.UserAccount;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(name = "user_roles")
public class UserRoleAssignment {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private UserAccount user;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 50)
    private UserRole role;

    @Column(name = "project_id")
    private UUID projectId;

    @Column(name = "scope_id")
    private UUID scopeId;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    protected UserRoleAssignment() {
    }

    public UserRoleAssignment(UserAccount user, UserRole role, UUID projectId, UUID scopeId) {
        this.user = user;
        this.role = role;
        this.projectId = projectId;
        this.scopeId = scopeId;
    }

    public UUID getId() {
        return id;
    }

    public UserAccount getUser() {
        return user;
    }

    public UserRole getRole() {
        return role;
    }

    public UUID getProjectId() {
        return projectId;
    }

    public UUID getScopeId() {
        return scopeId;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }
}
