package com.cloudnative.identity.role;

import com.cloudnative.identity.dto.RoleSelectionRequest;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class RoleSelectionValidatorTest {
    private static final UUID PROJECT_ID = UUID.fromString("11111111-1111-1111-1111-111111111111");
    private static final UUID SCOPE_ID = UUID.fromString("22222222-2222-2222-2222-222222222222");

    private ProjectRepository projectRepository;
    private ScopeRepository scopeRepository;
    private RoleSelectionValidator validator;

    @BeforeEach
    void setUp() {
        projectRepository = mock(ProjectRepository.class);
        scopeRepository = mock(ScopeRepository.class);
        validator = new RoleSelectionValidator(projectRepository, scopeRepository);
    }

    @Test
    void acceptsGlobalRoleWithoutProjectOrScope() {
        List<RoleSelectionValidator.ResolvedRoleSelection> resolved = validator.validateAndResolve(List.of(
                new RoleSelectionRequest(UserRole.writer, null, null)
        ));

        assertThat(resolved).hasSize(1);
        assertThat(resolved.get(0).projectId()).isNull();
        assertThat(resolved.get(0).scopeId()).isNull();
    }

    @Test
    void rejectsUnknownProject() {
        when(projectRepository.existsById(PROJECT_ID)).thenReturn(false);

        assertThatThrownBy(() -> validator.validateAndResolve(List.of(
                new RoleSelectionRequest(UserRole.reader, PROJECT_ID, null)
        )))
                .hasMessageContaining("projectId does not exist");
    }

    @Test
    void rejectsUnknownScope() {
        when(scopeRepository.findById(SCOPE_ID)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> validator.validateAndResolve(List.of(
                new RoleSelectionRequest(UserRole.writer, null, SCOPE_ID)
        )))
                .hasMessageContaining("scopeId does not exist");
    }

    @Test
    void rejectsScopeNotInProject() {
        when(projectRepository.existsById(PROJECT_ID)).thenReturn(true);

        Scope scope = mock(Scope.class);
        when(scope.getProjectId()).thenReturn(UUID.fromString("33333333-3333-3333-3333-333333333333"));
        when(scopeRepository.findById(SCOPE_ID)).thenReturn(Optional.of(scope));

        assertThatThrownBy(() -> validator.validateAndResolve(List.of(
                new RoleSelectionRequest(UserRole.approver, PROJECT_ID, SCOPE_ID)
        )))
                .hasMessageContaining("scopeId does not belong to the provided projectId");
    }

    @Test
    void infersProjectFromScopeWhenProjectIdIsMissing() {
        Scope scope = mock(Scope.class);
        when(scope.getProjectId()).thenReturn(PROJECT_ID);
        when(scopeRepository.findById(SCOPE_ID)).thenReturn(Optional.of(scope));

        List<RoleSelectionValidator.ResolvedRoleSelection> resolved = validator.validateAndResolve(List.of(
                new RoleSelectionRequest(UserRole.approver, null, SCOPE_ID)
        ));

        assertThat(resolved).hasSize(1);
        assertThat(resolved.get(0).projectId()).isEqualTo(PROJECT_ID);
        assertThat(resolved.get(0).scopeId()).isEqualTo(SCOPE_ID);
    }

    @Test
    void rejectsDuplicateSelections() {
        when(projectRepository.existsById(PROJECT_ID)).thenReturn(true);

        List<RoleSelectionRequest> selections = List.of(
                new RoleSelectionRequest(UserRole.writer, PROJECT_ID, null),
                new RoleSelectionRequest(UserRole.writer, PROJECT_ID, null)
        );

        assertThatThrownBy(() -> validator.validateAndResolve(selections))
                .hasMessageContaining("duplicate role selection is not allowed");
    }

    @Test
    void acceptsValidProjectAndScopeBinding() {
        when(projectRepository.existsById(PROJECT_ID)).thenReturn(true);

        Scope scope = mock(Scope.class);
        when(scope.getProjectId()).thenReturn(PROJECT_ID);
        when(scopeRepository.findById(SCOPE_ID)).thenReturn(Optional.of(scope));

        assertThatCode(() -> validator.validateAndResolve(List.of(
                new RoleSelectionRequest(UserRole.writer, PROJECT_ID, SCOPE_ID)
        ))).doesNotThrowAnyException();
    }
}
