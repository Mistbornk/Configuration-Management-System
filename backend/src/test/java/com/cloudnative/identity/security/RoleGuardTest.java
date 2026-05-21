package com.cloudnative.identity.security;

import com.cloudnative.identity.role.UserRole;
import com.cloudnative.identity.role.UserRoleAssignmentRepository;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class RoleGuardTest {
    private static final UUID USER_ID = UUID.fromString("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa");
    private final UserRoleAssignmentRepository repository = mock(UserRoleAssignmentRepository.class);
    private final RoleGuard roleGuard = new RoleGuard(repository);

    @Test
    void writerCanMutate() {
        when(repository.existsByUserIdAndRole(USER_ID, UserRole.writer)).thenReturn(true);

        UUID result = roleGuard.requireWriterOrAdmin(new AuthenticatedUser(USER_ID, "writer"));

        assertThat(result).isEqualTo(USER_ID);
    }

    @Test
    void readerCannotMutate() {
        assertThatThrownBy(() -> roleGuard.requireWriterOrAdmin(new AuthenticatedUser(USER_ID, "reader")))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("writer or admin role is required");
    }

    @Test
    void approverCanReview() {
        when(repository.existsByUserIdAndRole(USER_ID, UserRole.approver)).thenReturn(true);

        UUID result = roleGuard.requireApproverOrAdmin(new AuthenticatedUser(USER_ID, "approver"));

        assertThat(result).isEqualTo(USER_ID);
    }

    @Test
    void writerCannotReview() {
        when(repository.existsByUserIdAndRole(USER_ID, UserRole.writer)).thenReturn(true);

        assertThatThrownBy(() -> roleGuard.requireApproverOrAdmin(new AuthenticatedUser(USER_ID, "writer")))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("approver or admin role is required");
    }

    @Test
    void adminCanMutateAndReview() {
        when(repository.existsByUserIdAndRole(USER_ID, UserRole.admin)).thenReturn(true);

        AuthenticatedUser admin = new AuthenticatedUser(USER_ID, "admin");

        assertThat(roleGuard.requireWriterOrAdmin(admin)).isEqualTo(USER_ID);
        assertThat(roleGuard.requireApproverOrAdmin(admin)).isEqualTo(USER_ID);
    }
}
