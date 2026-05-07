package com.cloudnative.project;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface ProjectConfigurationSourceRepository extends JpaRepository<ProjectConfigurationSource, UUID> {
    List<ProjectConfigurationSource> findByProjectIdAndEnabledTrueOrderByPriorityAsc(UUID projectId);

    void deleteByProjectId(UUID projectId);

    boolean existsByTemplateConfigId(UUID templateConfigId);

    List<ProjectConfigurationSource> findByScopeIdAndEnabledTrueOrderByPriorityAsc(UUID scopeId);

    void deleteByScopeId(UUID scopeId);

    int countByScopeIdAndEnabledTrue(UUID scopeId);
}
