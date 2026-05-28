package com.cloudnative.configuration;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.EntityGraph;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ConfigurationRepository extends JpaRepository<Configuration, UUID> {
    @EntityGraph(attributePaths = "templateType")
    List<Configuration> findByKindOrderByUpdatedAtDesc(ConfigurationKind kind);

    @EntityGraph(attributePaths = "templateType")
    List<Configuration> findByKindAndDeletedAtIsNullOrderByUpdatedAtDesc(ConfigurationKind kind);

    @EntityGraph(attributePaths = "templateType")
    Optional<Configuration> findByIdAndKind(UUID id, ConfigurationKind kind);

    @EntityGraph(attributePaths = "templateType")
    Optional<Configuration> findByIdAndKindAndDeletedAtIsNull(UUID id, ConfigurationKind kind);

    Optional<Configuration> findFirstByKindAndTemplateType_IdAndStatusOrderByCreatedAtAsc(
            ConfigurationKind kind,
            UUID templateTypeId,
            ConfigurationStatus status
    );

    Optional<Configuration> findFirstByKindAndTemplateType_IdOrderByCreatedAtAsc(
            ConfigurationKind kind,
            UUID templateTypeId
    );

    boolean existsByKindAndTemplateType_IdAndDeletedAtIsNull(
            ConfigurationKind kind,
            UUID templateTypeId
    );
}
