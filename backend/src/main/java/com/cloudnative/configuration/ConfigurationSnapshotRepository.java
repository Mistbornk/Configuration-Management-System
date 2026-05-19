package com.cloudnative.configuration;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ConfigurationSnapshotRepository extends JpaRepository<ConfigurationSnapshot, UUID> {

    Optional<ConfigurationSnapshot> findFirstBySessionId(UUID sessionId);

    List<ConfigurationSnapshot> findBySessionIdIn(Collection<UUID> sessionIds);

    Optional<ConfigurationSnapshot>
        findFirstByConfigurationIdAndVersionGreaterThanOrderByVersionAsc(
            UUID configurationId,
            int version
        );

    Optional<ConfigurationSnapshot> findByConfigurationIdAndVersion(UUID configurationId, Integer version);
}
