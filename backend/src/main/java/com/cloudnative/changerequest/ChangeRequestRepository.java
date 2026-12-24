package com.cloudnative.changerequest;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface ChangeRequestRepository extends JpaRepository<ChangeRequest, UUID> {
    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @org.springframework.data.jpa.repository.Query("select r from ChangeRequest r where r.id = :id")
    java.util.Optional<ChangeRequest> findLockedById(@org.springframework.data.repository.query.Param("id") UUID id);
    List<ChangeRequest> findAllByOrderByCreatedAtDesc();
}
