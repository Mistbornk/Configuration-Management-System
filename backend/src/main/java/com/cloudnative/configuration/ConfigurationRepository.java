package com.cloudnative.configuration;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.EntityGraph;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ConfigurationRepository extends JpaRepository<Configuration, UUID> {
    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @org.springframework.data.jpa.repository.Query("select c from Configuration c where c.id = :id")
    Optional<Configuration> findLockedById(@org.springframework.data.repository.query.Param("id") UUID id);
    @EntityGraph(attributePaths = "templateType")
    List<Configuration> findByKindOrderByUpdatedAtDesc(ConfigurationKind kind);

    @EntityGraph(attributePaths = "templateType")
    List<Configuration> findByKindAndDeletedAtIsNullOrderByUpdatedAtDesc(ConfigurationKind kind);

    @EntityGraph(attributePaths = "templateType")
    Optional<Configuration> findByIdAndKind(UUID id, ConfigurationKind kind);

    @EntityGraph(attributePaths = "templateType")
    Optional<Configuration> findByIdAndKindAndDeletedAtIsNull(UUID id, ConfigurationKind kind);

    Optional<Configuration> findFirstByKindAndTemplateType_IdAndStatusAndDeletedAtIsNullOrderByCreatedAtAsc(
            ConfigurationKind kind,
            UUID templateTypeId,
            ConfigurationStatus status
    );

    Optional<Configuration> findFirstByKindAndTemplateType_IdAndDeletedAtIsNullOrderByCreatedAtAsc(
            ConfigurationKind kind,
            UUID templateTypeId
    );

    boolean existsByKindAndTemplateType_IdAndDeletedAtIsNull(
            ConfigurationKind kind,
            UUID templateTypeId
    );
}
