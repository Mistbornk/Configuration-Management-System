package com.cloudnative.changerequest;

import com.cloudnative.changerequest.dto.ChangeRequestCreateRequest;
import com.cloudnative.configuration.Configuration;
import com.cloudnative.configuration.ConfigurationContentParser;
import com.cloudnative.configuration.ConfigurationFormat;
import com.cloudnative.configuration.ConfigurationKind;
import com.cloudnative.configuration.ConfigurationRepository;
import com.cloudnative.configuration.ConfigurationService;
import com.cloudnative.configuration.ConfigurationStatus;
import com.cloudnative.configuration.TemplateType;
import com.cloudnative.identity.role.Project;
import com.cloudnative.identity.role.ProjectRepository;
import com.cloudnative.identity.role.Scope;
import com.cloudnative.identity.role.ScopeRepository;
import com.cloudnative.identity.role.UserRole;
import com.cloudnative.identity.role.UserRoleAssignmentRepository;
import com.cloudnative.identity.user.UserAccount;
import com.cloudnative.identity.user.UserAccountRepository;
import com.cloudnative.project.OverrideService;
import com.cloudnative.versioning.ChangeSession;
import com.cloudnative.versioning.ChangeSessionType;
import com.cloudnative.versioning.VersionHistoryService;
import com.cloudnative.versioning.dto.SessionChangeResponse;
import com.cloudnative.versioning.dto.SessionDetailResponse;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.JsonNodeFactory;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyIterable;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ChangeRequestServiceTest {
    private static final UUID REQUEST_ID = UUID.fromString("11111111-1111-1111-1111-111111111111");
    private static final UUID REQUESTER_ID = UUID.fromString("22222222-2222-2222-2222-222222222222");
    private static final UUID APPROVER_ID = UUID.fromString("33333333-3333-3333-3333-333333333333");
    private static final UUID PROJECT_ID = UUID.fromString("44444444-4444-4444-4444-444444444444");
    private static final UUID SCOPE_ID = UUID.fromString("55555555-5555-5555-5555-555555555555");
    private static final UUID TEMPLATE_ID = UUID.fromString("66666666-6666-6666-6666-666666666666");
    private static final UUID TEMPLATE_TYPE_ID = UUID.fromString("77777777-7777-7777-7777-777777777777");
    private static final UUID SESSION_ID = UUID.fromString("88888888-8888-8888-8888-888888888888");

    @Mock
    private ChangeRequestRepository changeRequestRepository;

    @Mock
    private ChangeRequestCommentRepository commentRepository;

    @Mock
    private VersionHistoryService versionHistoryService;

    @Mock
    private OverrideService overrideService;

    @Mock
    private ConfigurationService configurationService;

    @Mock
    private ConfigurationRepository configurationRepository;

    @Mock
    private ConfigurationContentParser configurationContentParser;

    @Mock
    private UserAccountRepository userAccountRepository;

    @Mock
    private UserRoleAssignmentRepository userRoleAssignmentRepository;

    @Mock
    private ScopeRepository scopeRepository;

    @Mock
    private ProjectRepository projectRepository;

    private final ObjectMapper objectMapper = new ObjectMapper();

    @Test
    void openOverrideRequestBuildsPayloadAndPreviewDiff() {
        ChangeRequest[] saved = new ChangeRequest[1];
        when(changeRequestRepository.save(any(ChangeRequest.class))).thenAnswer(invocation -> {
            ChangeRequest request = invocation.getArgument(0);
            setId(request, REQUEST_ID);
            saved[0] = request;
            return request;
        });
        when(changeRequestRepository.findById(REQUEST_ID)).thenAnswer(invocation -> Optional.of(saved[0]));
        when(commentRepository.findByChangeRequestIdOrderByCreatedAtAsc(REQUEST_ID))
                .thenReturn(List.of(comment(ChangeRequestCommentType.opened, REQUESTER_ID, null)));
        when(userAccountRepository.findAllById(anyIterable())).thenReturn(List.of(user(REQUESTER_ID, "alice")));
        when(scopeRepository.findById(SCOPE_ID)).thenReturn(Optional.of(new Scope(PROJECT_ID)));
        when(projectRepository.findById(PROJECT_ID)).thenReturn(Optional.of(project("Core API")));
        when(overrideService.currentState(PROJECT_ID, SCOPE_ID, TEMPLATE_ID, "feature.enabled"))
                .thenReturn(new OverrideService.OverrideState(JsonNodeFactory.instance.booleanNode(false), false));

        var response = service().open(new ChangeRequestCreateRequest(
                ChangeRequestTargetKind.override,
                PROJECT_ID,
                SCOPE_ID,
                null,
                "Enable feature flag",
                "roll out gradually",
                null,
                null,
                List.of(new ChangeRequestCreateRequest.OverrideItem(
                        TEMPLATE_ID,
                        "feature.enabled",
                        JsonNodeFactory.instance.booleanNode(true),
                        false
                ))
        ), REQUESTER_ID);

        assertThat(response.id()).isEqualTo(REQUEST_ID);
        assertThat(response.status()).isEqualTo(ChangeRequestStatus.pending);
        assertThat(response.requesterName()).isEqualTo("alice");
        assertThat(response.targetLabel()).isEqualTo("Core API");
        assertThat(response.diffs()).hasSize(1);
        assertThat(response.diffs().get(0).key()).isEqualTo("feature.enabled");
        assertThat(response.diffs().get(0).before()).isEqualTo("false");
        assertThat(response.diffs().get(0).after()).isEqualTo("true");
        verify(overrideService).validateScope(PROJECT_ID, SCOPE_ID);

        ArgumentCaptor<ChangeRequestComment> commentCaptor = ArgumentCaptor.forClass(ChangeRequestComment.class);
        verify(commentRepository).save(commentCaptor.capture());
        assertThat(commentCaptor.getValue().getEventType()).isEqualTo(ChangeRequestCommentType.opened);
    }

    @Test
    void rejectPreventsNonAdminApproverFromReviewingOwnRequest() {
        ChangeRequest request = overrideRequest();
        when(changeRequestRepository.findLockedById(REQUEST_ID)).thenReturn(Optional.of(request));
        when(userRoleAssignmentRepository.existsByUserIdAndRole(REQUESTER_ID, UserRole.admin)).thenReturn(false);
        when(userRoleAssignmentRepository.existsByUserIdAndRole(REQUESTER_ID, UserRole.approver)).thenReturn(true);

        ChangeRequestService service = service();

        assertThatThrownBy(() -> service.reject(REQUEST_ID, REQUESTER_ID, "looks good"))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("cannot review your own change request");
    }

    @Test
    void approveTemplateRequestAppliesUpdateAndReturnsAppliedDiff() {
        when(configurationRepository.findLockedById(TEMPLATE_ID)).thenReturn(Optional.of(template()));
        ChangeRequest request = templateUpdateRequest();
        when(changeRequestRepository.findLockedById(REQUEST_ID)).thenReturn(Optional.of(request));
        ChangeSession session = new ChangeSession(
                ChangeSessionType.cr,
                REQUESTER_ID,
                REQUEST_ID,
                "Update template",
                "refresh timeout"
        );
        setId(session, SESSION_ID);

        when(changeRequestRepository.findById(REQUEST_ID)).thenReturn(Optional.of(request));
        when(userRoleAssignmentRepository.existsByUserIdAndRole(APPROVER_ID, UserRole.admin)).thenReturn(true);
        when(versionHistoryService.createSession(ChangeSessionType.cr, REQUESTER_ID, REQUEST_ID, "Update template", "refresh timeout"))
                .thenReturn(session);
        when(versionHistoryService.getSessionDetail(SESSION_ID)).thenReturn(sessionDetail());
        when(commentRepository.findByChangeRequestIdOrderByCreatedAtAsc(REQUEST_ID))
                .thenReturn(List.of(comment(ChangeRequestCommentType.approved, APPROVER_ID, "approved")));
        when(userAccountRepository.findAllById(anyIterable()))
                .thenReturn(List.of(user(REQUESTER_ID, "alice"), user(APPROVER_ID, "bob")));
        when(configurationRepository.findById(TEMPLATE_ID)).thenReturn(Optional.of(template()));

        var response = service().approve(REQUEST_ID, APPROVER_ID, "approved");

        assertThat(response.status()).isEqualTo(ChangeRequestStatus.approved);
        assertThat(response.approverName()).isEqualTo("bob");
        assertThat(response.sessionId()).isEqualTo(SESSION_ID);
        assertThat(response.diffs()).extracting("key").containsExactly("timeout");
        assertThat(response.diffs().get(0).before()).isEqualTo("30");
        assertThat(response.diffs().get(0).after()).isEqualTo("60");
        verify(configurationService).applyTemplateUpdate(any(), any(), any(), any());
    }

    private ChangeRequestService service() {
        return new ChangeRequestService(
                changeRequestRepository,
                commentRepository,
                versionHistoryService,
                overrideService,
                configurationService,
                configurationRepository,
                configurationContentParser,
                userAccountRepository,
                userRoleAssignmentRepository,
                scopeRepository,
                projectRepository,
                org.mockito.Mockito.mock(com.cloudnative.project.ProjectCompositionService.class),
                objectMapper
        );
    }

    private ChangeRequest overrideRequest() {
        ChangeRequest request = new ChangeRequest(
                ChangeRequestTargetKind.override,
                PROJECT_ID,
                SCOPE_ID,
                null,
                REQUESTER_ID,
                "Enable feature flag",
                "roll out gradually",
                objectMapper.createObjectNode()
        );
        setId(request, REQUEST_ID);
        return request;
    }

    private ChangeRequest templateUpdateRequest() {
        var payload = objectMapper.createObjectNode();
        payload.put("action", "update");
        payload.put("baseVersion", 1);
        var template = payload.putObject("template");
        template.put("name", "login-prod.json");
        template.put("format", ConfigurationFormat.json.name());
        template.put("rawContent", "{\"timeout\":60}");
        template.put("templateTypeId", TEMPLATE_TYPE_ID.toString());
        template.put("status", ConfigurationStatus.active.name());

        ChangeRequest request = new ChangeRequest(
                ChangeRequestTargetKind.template,
                null,
                null,
                TEMPLATE_ID,
                REQUESTER_ID,
                "Update template",
                "refresh timeout",
                payload
        );
        setId(request, REQUEST_ID);
        return request;
    }

    private SessionDetailResponse sessionDetail() {
        return new SessionDetailResponse(
                SESSION_ID,
                ChangeSessionType.cr,
                "Update template",
                "refresh timeout",
                REQUESTER_ID,
                "alice",
                REQUEST_ID,
                null,
                true,
                null,
                "template",
                TEMPLATE_ID,
                1,
                2,
                List.of(new SessionChangeResponse(
                        "timeout",
                        null,
                        null,
                        null,
                        JsonNodeFactory.instance.numberNode(30),
                        JsonNodeFactory.instance.numberNode(60),
                        false,
                        false,
                        true,
                        null
                )),
                false
        );
    }

    private ChangeRequestComment comment(ChangeRequestCommentType type, UUID authorId, String body) {
        ChangeRequestComment comment = new ChangeRequestComment(REQUEST_ID, authorId, type, body);
        setId(comment, UUID.randomUUID());
        return comment;
    }

    private UserAccount user(UUID id, String username) {
        UserAccount user = new UserAccount(username, "hash");
        setId(user, id);
        return user;
    }

    private Project project(String name) {
        Project project = new Project("core-api", name);
        setId(project, PROJECT_ID);
        return project;
    }

    private Configuration template() {
        TemplateType type = new TemplateType("login", "Login", null);
        setId(type, TEMPLATE_TYPE_ID);
        Configuration template = new Configuration(
                "login-prod.json",
                ConfigurationFormat.json,
                "{\"timeout\":30}",
                objectMapper.createObjectNode().put("timeout", 30),
                ConfigurationKind.template,
                type,
                ConfigurationStatus.active,
                REQUESTER_ID
        );
        setId(template, TEMPLATE_ID);
        return template;
    }

    private void setId(Object target, UUID id) {
        ReflectionTestUtils.setField(target, "id", id);
    }
}
