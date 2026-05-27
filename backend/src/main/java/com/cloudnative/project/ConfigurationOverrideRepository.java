package com.cloudnative.project;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ConfigurationOverrideRepository extends JpaRepository<ConfigurationOverride, UUID> {

    Optional<ConfigurationOverride> findByProjectIdAndScopeIdAndTemplateConfigIdAndConfigKey(
            UUID projectId, UUID scopeId, UUID templateConfigId, String configKey);

    List<ConfigurationOverride> findByProjectIdAndScopeIdAndIsDeletedFalse(
            UUID projectId, UUID scopeId);
}
