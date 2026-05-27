package com.cloudnative.versioning;

import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface ConfigurationOverrideHistoryRepository
        extends JpaRepository<ConfigurationOverrideHistory, UUID> {

    List<ConfigurationOverrideHistory> findBySessionId(UUID sessionId);

    List<ConfigurationOverrideHistory> findBySessionIdIn(Collection<UUID> sessionIds);

    List<ConfigurationOverrideHistory>
        findByProjectIdAndScopeIdAndTemplateConfigIdAndConfigKeyAndCreatedAtGreaterThanOrderByCreatedAtAsc(
            UUID projectId,
            UUID scopeId,
            UUID templateConfigId,
            String configKey,
            LocalDateTime createdAt
        );
}
