package com.cloudnative.changerequest;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface ChangeRequestCommentRepository extends JpaRepository<ChangeRequestComment, UUID> {
    List<ChangeRequestComment> findByChangeRequestIdOrderByCreatedAtAsc(UUID changeRequestId);
}
