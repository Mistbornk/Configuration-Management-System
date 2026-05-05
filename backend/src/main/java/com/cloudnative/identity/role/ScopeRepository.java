package com.cloudnative.identity.role;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface ScopeRepository extends JpaRepository<Scope, UUID> {
    boolean existsByIdAndProjectId(UUID id, UUID projectId);

    List<Scope> findAllByOrderByProjectIdAscIdAsc();
}
