package com.cloudnative.identity.role;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.UUID;

public interface UserRoleAssignmentRepository extends JpaRepository<UserRoleAssignment, UUID> {
    @Query("select assignment from UserRoleAssignment assignment where assignment.user.id = :userId order by assignment.createdAt asc")
    List<UserRoleAssignment> findAllByUserId(@Param("userId") UUID userId);

    @Query("select assignment from UserRoleAssignment assignment order by assignment.user.id asc, assignment.createdAt asc")
    List<UserRoleAssignment> findAllOrderByUserIdAndCreatedAt();

    @Query("select count(assignment) > 0 from UserRoleAssignment assignment where assignment.user.id = :userId and assignment.role = :role")
    boolean existsByUserIdAndRole(@Param("userId") UUID userId, @Param("role") UserRole role);

    /** Locks the rows so that two admins cannot demote each other at the same time. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select assignment from UserRoleAssignment assignment where assignment.role = :role order by assignment.id")
    List<UserRoleAssignment> findLockedByRole(@Param("role") UserRole role);

    @Modifying
    @Query("delete from UserRoleAssignment assignment where assignment.user.id = :userId")
    void deleteAllByUserId(@Param("userId") UUID userId);
}
