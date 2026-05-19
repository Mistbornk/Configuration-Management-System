package com.cloudnative.versioning;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface ChangeSessionRepository extends JpaRepository<ChangeSession, UUID> {
    List<ChangeSession> findAllByOrderByCreatedAtDesc();
}
