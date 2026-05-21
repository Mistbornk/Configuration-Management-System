package com.cloudnative.identity.security;

import com.cloudnative.identity.role.UserRole;
import com.cloudnative.identity.role.UserRoleAssignment;
import com.cloudnative.identity.role.UserRoleAssignmentRepository;
import com.cloudnative.identity.user.UserAccount;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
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
        when(repository.findAllByUserId(USER_ID)).thenReturn(assignments(UserRole.writer));

        UUID result = roleGuard.requireWriterOrAdmin(new AuthenticatedUser(USER_ID, "writer"));

        assertThat(result).isEqualTo(USER_ID);
    }

    @Test
    void readerCannotMutate() {
        when(repository.findAllByUserId(USER_ID)).thenReturn(assignments(UserRole.reader));

        assertThatThrownBy(() -> roleGuard.requireWriterOrAdmin(new AuthenticatedUser(USER_ID, "reader")))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("writer or admin role is required");
    }

    @Test
    void approverCanReview() {
        when(repository.findAllByUserId(USER_ID)).thenReturn(assignments(UserRole.approver));

        UUID result = roleGuard.requireApproverOrAdmin(new AuthenticatedUser(USER_ID, "approver"));

        assertThat(result).isEqualTo(USER_ID);
    }

    @Test
    void writerCannotReview() {
        when(repository.findAllByUserId(USER_ID)).thenReturn(assignments(UserRole.writer));

        assertThatThrownBy(() -> roleGuard.requireApproverOrAdmin(new AuthenticatedUser(USER_ID, "writer")))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("approver or admin role is required");
    }

    @Test
    void adminCanMutateAndReview() {
        when(repository.findAllByUserId(USER_ID)).thenReturn(assignments(UserRole.admin));

        AuthenticatedUser admin = new AuthenticatedUser(USER_ID, "admin");

        assertThat(roleGuard.requireWriterOrAdmin(admin)).isEqualTo(USER_ID);
        assertThat(roleGuard.requireApproverOrAdmin(admin)).isEqualTo(USER_ID);
    }

    private List<UserRoleAssignment> assignments(UserRole role) {
        return List.of(new UserRoleAssignment(new UserAccount(role.name(), "hash"), role, null, null));
    }
}
