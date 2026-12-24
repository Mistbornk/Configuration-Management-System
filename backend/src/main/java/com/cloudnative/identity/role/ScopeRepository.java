package com.cloudnative.identity.role;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ScopeRepository extends JpaRepository<Scope, UUID> {
    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @org.springframework.data.jpa.repository.Query("select s from Scope s where s.id = :id")
    Optional<Scope> findLockedById(@org.springframework.data.repository.query.Param("id") UUID id);
    boolean existsByIdAndProjectId(UUID id, UUID projectId);

    List<Scope> findAllByOrderByProjectIdAscIdAsc();

    Optional<Scope> findFirstByProjectIdAndSiteIsNullAndEnvironmentIsNull(UUID projectId);

    @Query("""
            select scope
            from Scope scope
            left join fetch scope.site
            left join fetch scope.environment
            where scope.projectId = :projectId
            order by scope.site.siteCode asc, scope.environment.envCode asc
            """)
    List<Scope> findByProjectIdWithSiteAndEnvironment(@Param("projectId") UUID projectId);

    @Query("""
            select scope
            from Scope scope
            left join fetch scope.site
            left join fetch scope.environment
            where scope.id = :scopeId and scope.projectId = :projectId
            """)
    Optional<Scope> findByIdAndProjectIdWithSiteAndEnvironment(
            @Param("scopeId") UUID scopeId,
            @Param("projectId") UUID projectId
    );

    void deleteByProjectId(UUID projectId);

    boolean existsByProjectIdAndSiteIdAndEnvironmentId(UUID projectId, UUID siteId, UUID environmentId);
}
