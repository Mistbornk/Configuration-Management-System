package com.cloudnative.configuration;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ConfigurationRepository extends JpaRepository<Configuration, UUID> {
    List<Configuration> findByKindOrderByUpdatedAtDesc(ConfigurationKind kind);

    Optional<Configuration> findByIdAndKind(UUID id, ConfigurationKind kind);
}
