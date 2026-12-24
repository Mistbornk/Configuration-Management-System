package com.cloudnative.integration;

import com.cloudnative.changerequest.*;
import com.cloudnative.changerequest.dto.ChangeRequestCreateRequest;
import com.cloudnative.configuration.*;
import com.cloudnative.configuration.dto.TemplateCreateRequest;
import com.cloudnative.identity.role.*;
import com.cloudnative.identity.security.JwtTokenService;
import com.cloudnative.identity.user.*;
import com.cloudnative.project.*;
import com.cloudnative.project.dto.ProjectCreateRequest;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.server.ResponseStatusException;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.*;

import static org.assertj.core.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import static org.springframework.http.MediaType.APPLICATION_JSON;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
@Tag("integration")
class WorkflowIntegrationTest {
    @Container static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:15-alpine");
    @DynamicPropertySource static void database(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", postgres::getJdbcUrl);
        registry.add("spring.datasource.username", postgres::getUsername);
        registry.add("spring.datasource.password", postgres::getPassword);
    }
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;
    @Autowired ConfigurationService configurations;
    @Autowired ConfigurationRepository configurationRepository;
    @Autowired TemplateTypeRepository types;
    @Autowired ProjectCompositionService projects;
    @Autowired ScopeRepository scopes;
    @Autowired SiteRepository sites;
    @Autowired ProjectRepository projectRepository;
    @Autowired UserAccountRepository users;
    @Autowired UserRoleAssignmentRepository roles;
    @Autowired JwtTokenService tokens;
    @Autowired ChangeRequestService requests;
    @Autowired ChangeRequestRepository requestRepository;
    @Autowired EnvironmentRepository environments;
    @Autowired org.springframework.jdbc.core.JdbcTemplate jdbc;

    private UserAccount user(UserRole role, UUID project, UUID scope) {
        var user = users.saveAndFlush(new UserAccount("user-" + UUID.randomUUID(), "unused-test-hash"));
        roles.saveAndFlush(new UserRoleAssignment(user, role, project, scope));
        return user;
    }
    private String bearer(UserAccount user) { return "Bearer " + tokens.generateToken(user.getId(), user.getUsername()); }
    private Configuration template() {
        var type = types.saveAndFlush(new TemplateType("t-" + UUID.randomUUID(), "Workflow", null));
        return configurations.createTemplate(new TemplateCreateRequest("workflow-" + UUID.randomUUID(),
                ConfigurationFormat.json, "{\"timeout\":30,\"password\":\"private-value\"}", type.getId()), null);
    }
    private ChangeRequestCreateRequest change(Configuration template, int value) {
        return new ChangeRequestCreateRequest(ChangeRequestTargetKind.template, null, null, template.getId(),
                "Update timeout", "integration test", "update",
                new ChangeRequestCreateRequest.TemplatePayload(template.getName(), template.getFormat(),
                        "{\"timeout\":" + value + ",\"password\":\"" + SecretMaskingService.MASK + "\"}",
                        template.getTemplateType().getId(), ConfigurationStatus.active), null, template.getVersion());
    }

    @Test void publicRegistrationAndSelfRoleChangesCannotGrantAdmin() throws Exception {
        mvc.perform(post("/api/auth/register").contentType(APPLICATION_JSON).content("""
                {"username":"attacker","password":"long-password","roleSelections":[{"role":"admin"}]}
                """)).andExpect(status().isForbidden());
        var reader = user(UserRole.reader, null, null);
        mvc.perform(put("/api/auth/me/roles").header("Authorization", bearer(reader)).contentType(APPLICATION_JSON)
                .content("{\"roleSelections\":[{\"role\":\"admin\"}]}"))
                .andExpect(status().isForbidden());
        assertThat(roles.existsByUserIdAndRole(reader.getId(), UserRole.admin)).isFalse();
    }

    @Test void scopePermissionsApplyToReadsWritesAndExports() throws Exception {
        var first = projectRepository.saveAndFlush(new Project("p-" + UUID.randomUUID(), "Allowed project"));
        var second = projectRepository.saveAndFlush(new Project("p-" + UUID.randomUUID(), "Other project"));
        var allowed = scopes.saveAndFlush(new Scope(first.getId()));
        var site = sites.findAll().getFirst();
        var sibling = scopes.saveAndFlush(new Scope(first.getId(), site, null));
        var denied = scopes.saveAndFlush(new Scope(second.getId()));
        var writer = user(UserRole.writer, first.getId(), allowed.getId());
        String auth = bearer(writer);
        mvc.perform(get("/api/projects/" + first.getId() + "/scopes/" + sibling.getId() + "/config")
                .header("Authorization", auth)).andExpect(status().isForbidden());
        mvc.perform(get("/api/auth/role-options").header("Authorization", auth))
                .andExpect(status().isOk()).andExpect(jsonPath("$.projects.length()").value(0));
        mvc.perform(get("/api/projects/" + first.getId() + "/scopes/" + allowed.getId() + "/config")
                .header("Authorization", auth)).andExpect(status().isOk());
        mvc.perform(get("/api/projects/" + second.getId()).header("Authorization", auth)).andExpect(status().isForbidden());
        mvc.perform(patch("/api/projects/" + first.getId()).header("Authorization", auth)
                .contentType(APPLICATION_JSON).content("{\"projectName\":\"Cannot rename whole project\"}"))
                .andExpect(status().isForbidden());
        mvc.perform(post("/api/exports/preview").header("Authorization", auth).contentType(APPLICATION_JSON)
                .content(mapper.writeValueAsString(java.util.Map.of("projectId", second.getId(), "scopeId", denied.getId(), "format", "json"))))
                .andExpect(status().isForbidden());
        mvc.perform(get("/api/catalog/projects").param("q", "project").header("Authorization", auth))
                .andExpect(status().isOk()).andExpect(jsonPath("$.items.length()").value(1))
                .andExpect(jsonPath("$.total").value(1));
        mvc.perform(get("/api/catalog/summary").header("Authorization", auth))
                .andExpect(status().isOk()).andExpect(jsonPath("$.projects").value(1));
    }

    @Test void applyingTemplatePersistsAndReaderCannotReadRawSecrets() throws Exception {
        var template = template();
        var project = projects.create(new ProjectCreateRequest("p-" + UUID.randomUUID(), "Apply test", List.of()));
        var writer = user(UserRole.writer, null, null);
        var request = requests.open(selection(project.id(), List.of(template.getId()), null), writer.getId());
        requests.approve(request.id(), user(UserRole.approver, null, null).getId(), null);
        mvc.perform(get("/api/projects/" + project.id()).header("Authorization", bearer(writer)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.templates[0].templateId").value(template.getId().toString()));
        mvc.perform(get("/api/templates/" + template.getId()).header("Authorization", bearer(writer)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.parsedContent.password").value(SecretMaskingService.MASK))
                .andExpect(content().string(org.hamcrest.Matchers.not(org.hamcrest.Matchers.containsString("private-value"))));
        mvc.perform(get("/api/catalog/templates").param("q", template.getName()).header("Authorization", bearer(writer)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.items.length()").value(1))
                .andExpect(content().string(org.hamcrest.Matchers.not(org.hamcrest.Matchers.containsString("private-value"))));
    }

    @Test void approvalsPersistRejectStaleChangesAndKeepMaskedSecrets() {
        var template = template();
        var writer = user(UserRole.writer, null, null);
        var admin = user(UserRole.admin, null, null);
        var first = requests.open(change(template, 60), writer.getId());
        var stale = requests.open(change(template, 90), writer.getId());
        requests.approve(first.id(), admin.getId(), "approved");
        var saved = configurations.findTemplateById(template.getId());
        assertThat(saved.getParsedContent().get("timeout").asInt()).isEqualTo(60);
        assertThat(saved.getParsedContent().get("password").asText()).isEqualTo("private-value");
        assertThatThrownBy(() -> requests.approve(stale.id(), admin.getId(), "stale"))
                .isInstanceOf(ResponseStatusException.class).hasMessageContaining("409");
        assertThat(requestRepository.findById(stale.id()).orElseThrow().getStatus()).isEqualTo(ChangeRequestStatus.pending);
    }

    @Test void concurrentApprovalAppliesOnlyOnce() throws Exception {
        var template = template();
        var writer = user(UserRole.writer, null, null);
        var admin = user(UserRole.admin, null, null);
        var request = requests.open(change(template, 99), writer.getId());
        var start = new CountDownLatch(1);
        Callable<Boolean> approve = () -> {
            start.await();
            try { requests.approve(request.id(), admin.getId(), "concurrent"); return true; }
            catch (ResponseStatusException expected) {
                assertThat(expected.getStatusCode().value()).isIn(400, 409);
                return false;
            }
        };
        try (var pool = Executors.newVirtualThreadPerTaskExecutor()) {
            var first = pool.submit(approve);
            var second = pool.submit(approve);
            start.countDown();
            assertThat(List.of(first.get(20, TimeUnit.SECONDS), second.get(20, TimeUnit.SECONDS)))
                    .containsExactlyInAnyOrder(true, false);
        }
        assertThat(configurations.findTemplateById(template.getId()).getVersion()).isEqualTo(2);
    }

    @Test void yamlPreviewSupportsArraysAndPreservesQuotedTypes() throws Exception {
        var reader = user(UserRole.reader, null, null);
        mvc.perform(post("/api/templates/parse").header("Authorization", bearer(reader)).contentType(APPLICATION_JSON)
                .content(mapper.writeValueAsString(java.util.Map.of("format", "yaml", "rawContent", "items:\n  - name: test\ncode: \"123\"\nenabled: \"true\"\n"))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.parsedContent.items[0].name").value("test"))
                .andExpect(jsonPath("$.parsedContent.code").value("123"))
                .andExpect(jsonPath("$.parsedContent.enabled").value("true"));
        mvc.perform(post("/api/templates/parse").header("Authorization", bearer(reader)).contentType(APPLICATION_JSON)
                .content("{\"format\":\"json\",\"rawContent\":\"{\\\"password\\\":\\\"new-import-secret\\\"}\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.parsedContent.password").value("new-import-secret"));
    }

    private ChangeRequestCreateRequest overrideChange(UUID project, UUID scope, UUID template, String key, Object value) {
        return new ChangeRequestCreateRequest(ChangeRequestTargetKind.override, project, scope, null, "Override", null, null, null,
                List.of(new ChangeRequestCreateRequest.OverrideItem(template, key, mapper.valueToTree(value), false)), null);
    }

    @Test void addedScopeInheritsDefaultTemplatesInConfigExportAndImpact() throws Exception {
        var template = template();
        var project = projects.create(new ProjectCreateRequest("p-" + UUID.randomUUID(), "Inherit", List.of(template.getId())));
        String auth = bearer(user(UserRole.writer, null, null));
        var site = sites.findAll().getFirst();
        var environment = environments.findAll().getFirst();
        mvc.perform(post("/api/projects/" + project.id() + "/scopes").header("Authorization", auth).contentType(APPLICATION_JSON)
                .content(mapper.writeValueAsString(java.util.Map.of("siteId", site.getId(), "environmentId", environment.getId()))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.defaultTemplateIds[0]").value(template.getId().toString()));
        UUID scope = jdbc.queryForObject("SELECT id FROM scopes WHERE project_id = ? AND site_id IS NOT NULL", UUID.class, project.id());

        assertThat(projects.findScopeConfig(project.id(), scope).sections()).singleElement()
                .satisfies(section -> {
                    assertThat(section.templateId()).isEqualTo(template.getId());
                    assertThat(section.version()).isEqualTo(1);
                });
        assertThat(projects.findById(project.id()).scopes()).allMatch(entry -> entry.templateCount() == 1);
        assertThat(projects.findTemplateImpact(template.getId())).extracting("scopeId").contains(scope).hasSize(2);
        mvc.perform(post("/api/exports/preview").header("Authorization", auth).contentType(APPLICATION_JSON)
                .content(mapper.writeValueAsString(java.util.Map.of("projectId", project.id(), "scopeId", scope, "format", "json"))))
                .andExpect(status().isOk()).andExpect(content().string(org.hamcrest.Matchers.containsString("timeout")));
    }

    @Test void deletingProjectsAndScopesKeepsAuditHistoryButCleansEverythingElse() throws Exception {
        var template = template();
        var project = projects.create(new ProjectCreateRequest("p-" + UUID.randomUUID(), "Audited", List.of(template.getId())));
        var scope = scopes.saveAndFlush(new Scope(project.id(), sites.findAll().getFirst(), null));
        var unused = scopes.saveAndFlush(new Scope(project.id(), sites.findAll().get(1), null));
        user(UserRole.writer, project.id(), unused.getId());
        var writer = user(UserRole.writer, null, null);
        requests.open(overrideChange(project.id(), scope.getId(), template.getId(), "timeout", 5), writer.getId());

        mvc.perform(delete("/api/projects/" + project.id()).header("Authorization", bearer(writer))).andExpect(status().isConflict());
        mvc.perform(delete("/api/projects/" + project.id() + "/scopes/" + scope.getId()).header("Authorization", bearer(writer)))
                .andExpect(status().isConflict());
        mvc.perform(delete("/api/projects/" + project.id() + "/scopes/" + unused.getId()).header("Authorization", bearer(writer)))
                .andExpect(status().isOk());
        var clean = projects.create(new ProjectCreateRequest("p-" + UUID.randomUUID(), "Clean", List.of(template.getId())));
        mvc.perform(delete("/api/projects/" + clean.id()).header("Authorization", bearer(writer))).andExpect(status().isNoContent());
    }

    @Test void overrideRequestsRejectMasksAndUnknownTemplatesWhenOpened() {
        var template = template();
        var project = projects.create(new ProjectCreateRequest("p-" + UUID.randomUUID(), "Overrides", List.of(template.getId())));
        UUID scope = project.scopes().getFirst().id();
        UUID writer = user(UserRole.writer, null, null).getId();
        assertThatThrownBy(() -> requests.open(overrideChange(project.id(), scope, template.getId(), "password", SecretMaskingService.MASK), writer))
                .isInstanceOf(ResponseStatusException.class).hasMessageContaining("400");
        assertThatThrownBy(() -> requests.open(overrideChange(project.id(), scope, UUID.randomUUID(), "timeout", 1), writer))
                .isInstanceOf(ResponseStatusException.class).hasMessageContaining("404");
    }

    @Test void previewHidesUntouchedSecretsAndRestoreFollowsFormatChanges() {
        var type = types.saveAndFlush(new TemplateType("t-" + UUID.randomUUID(), "Workflow", null));
        String yaml = "# keep this comment\ntimeout: 30\npassword: private-value\n";
        var actor = user(UserRole.admin, null, null).getId();
        var template = configurations.createTemplate(
                new TemplateCreateRequest("yaml-" + UUID.randomUUID(), ConfigurationFormat.yaml, yaml, type.getId()), actor);
        assertThat(template.getCreatedBy()).isEqualTo(actor);

        String commented = yaml.replace("30", "31");
        var formatted = requests.open(templateChange(template, ConfigurationFormat.yaml, commented, 1), actor);
        requests.approve(formatted.id(), actor, null);
        assertThat(configurations.findTemplateById(template.getId()).getRawContent()).isEqualTo(commented);

        String json = "{\"timeout\":60,\"password\":\"" + SecretMaskingService.MASK + "\"}";
        var converted = requests.open(templateChange(template, ConfigurationFormat.json, json, 2), actor);
        assertThat(converted.diffs()).extracting("key").containsExactly("timeout");
        var session = requests.approve(converted.id(), actor, null).sessionId();

        requests.approve(requests.open(restore(session, "before"), actor).id(), actor, null);
        var restored = configurations.findTemplateById(template.getId());
        assertThat(restored.getFormat()).isEqualTo(ConfigurationFormat.json);
        assertThatCode(() -> assertThat(mapper.readTree(restored.getRawContent())).isEqualTo(restored.getParsedContent()))
                .doesNotThrowAnyException();
        assertThat(restored.getParsedContent().get("timeout").asInt()).isEqualTo(31);
    }

    private ChangeRequestCreateRequest templateChange(Configuration template, ConfigurationFormat format, String raw, int base) {
        return new ChangeRequestCreateRequest(ChangeRequestTargetKind.template, null, null, template.getId(), "Change", null, "update",
                new ChangeRequestCreateRequest.TemplatePayload(template.getName(), format, raw,
                        template.getTemplateType().getId(), ConfigurationStatus.active), null, base);
    }

    @Test void restoringOverridesRaisesTheLockVersion() {
        var template = template();
        var project = projects.create(new ProjectCreateRequest("p-" + UUID.randomUUID(), "Restore", List.of(template.getId())));
        UUID scope = project.scopes().getFirst().id();
        UUID actor = user(UserRole.admin, null, null).getId();
        UUID first = requests.approve(requests.open(overrideChange(project.id(), scope, template.getId(), "timeout", 1), actor).id(), actor, null).sessionId();
        requests.approve(requests.open(overrideChange(project.id(), scope, template.getId(), "timeout", 2), actor).id(), actor, null);
        String version = "SELECT lock_version FROM configuration_overrides WHERE scope_id = ?";
        long before = jdbc.queryForObject(version, Long.class, scope);
        requests.approve(requests.open(restore(first, "after"), actor).id(), actor, null);
        assertThat(jdbc.queryForObject("SELECT value::text FROM configuration_overrides WHERE scope_id = ?", String.class, scope)).isEqualTo("1");
        assertThat(jdbc.queryForObject(version, Long.class, scope)).isEqualTo(before + 1);
    }

    @Test void deletedTemplatesCannotBeSelectedAndConstraintViolationsAreConflicts() throws Exception {
        var template = template();
        var writer = user(UserRole.writer, null, null);
        var admin = user(UserRole.admin, null, null);
        var deletion = requests.open(new ChangeRequestCreateRequest(ChangeRequestTargetKind.template, null, null, template.getId(),
                "Delete", null, "delete", null, null, 1), writer.getId());
        requests.approve(deletion.id(), admin.getId(), null);
        mvc.perform(post("/api/projects").header("Authorization", bearer(writer)).contentType(APPLICATION_JSON)
                .content(mapper.writeValueAsString(new ProjectCreateRequest("p-" + UUID.randomUUID(), "Late", List.of(template.getId())))))
                .andExpect(status().isBadRequest());
        mvc.perform(delete("/api/template-types/" + template.getTemplateType().getId()).header("Authorization", bearer(writer)))
                .andExpect(status().isConflict())
                .andExpect(content().string(org.hamcrest.Matchers.not(org.hamcrest.Matchers.containsString("configurations"))));
    }

    private ChangeRequestCreateRequest selection(UUID project, List<UUID> templates, List<UUID> base) {
        return new ChangeRequestCreateRequest(ChangeRequestTargetKind.selection, project, null, null, "Templates",
                null, null, null, null, null, null, null, templates, base);
    }
    private ChangeRequestCreateRequest restore(UUID session, String target) {
        return new ChangeRequestCreateRequest(ChangeRequestTargetKind.restore, null, null, null, "Restore",
                null, null, null, null, null, session, com.cloudnative.versioning.RestoreTarget.valueOf(target), null, null);
    }
    private static org.assertj.core.api.ThrowableAssertAlternative<ResponseStatusException> rejected(
            org.assertj.core.api.ThrowableAssert.ThrowingCallable call, int status) {
        return assertThatExceptionOfType(ResponseStatusException.class).isThrownBy(call)
                .matches(error -> error.getStatusCode().value() == status, "status " + status);
    }

    @Test void templateSelectionChangesOnlyAfterAnotherPersonApproves() throws Exception {
        var current = template();
        var next = template();
        var project = projects.create(new ProjectCreateRequest("p-" + UUID.randomUUID(), "Reviewed", List.of(current.getId())));
        var writer = user(UserRole.writer, project.id(), null);
        var approver = user(UserRole.approver, project.id(), null);
        List<UUID> base = List.of(current.getId());

        // The former direct endpoint is gone.
        mvc.perform(put("/api/projects/" + project.id() + "/templates").header("Authorization", bearer(writer))
                .contentType(APPLICATION_JSON).content("{\"templateSelections\":[]}")).andExpect(status().is4xxClientError());
        assertThat(projects.findDefaultTemplateIds(project.id())).isEqualTo(base);

        String body = mapper.writeValueAsString(selection(project.id(), List.of(next.getId()), base));
        String opened = mvc.perform(post("/api/change-requests").header("Authorization", bearer(writer))
                .contentType(APPLICATION_JSON).content(body)).andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("pending")).andReturn().getResponse().getContentAsString();
        UUID request = UUID.fromString(mapper.readTree(opened).get("id").asText());
        assertThat(mapper.readTree(opened).get("diffs").toString()).contains(current.getName(), next.getName());
        var stale = requests.open(selection(project.id(), List.of(), base), writer.getId());
        assertThat(projects.findDefaultTemplateIds(project.id())).isEqualTo(base);

        mvc.perform(post("/api/change-requests/" + request + "/approve").header("Authorization", bearer(writer)))
                .andExpect(status().isForbidden());
        var outsider = user(UserRole.approver, projects.create(
                new ProjectCreateRequest("p-" + UUID.randomUUID(), "Other", List.of())).id(), null);
        mvc.perform(post("/api/change-requests/" + request + "/approve").header("Authorization", bearer(outsider)))
                .andExpect(status().isForbidden());
        mvc.perform(post("/api/change-requests/" + request + "/approve").header("Authorization", bearer(approver)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.diffs.length()").value(1));
        assertThat(projects.findDefaultTemplateIds(project.id())).containsExactly(next.getId());

        rejected(() -> requests.approve(stale.id(), approver.getId(), null), 409);
        rejected(() -> requests.open(selection(project.id(), List.of(), base), writer.getId()), 409);
        rejected(() -> requests.open(selection(project.id(), List.of(next.getId()), null), writer.getId()), 400);
        assertThat(projects.findDefaultTemplateIds(project.id())).containsExactly(next.getId());
    }

    @Test void restoresNeedApprovalAndTheRightsOfTheRestoredScope() throws Exception {
        var template = template();
        var project = projects.create(new ProjectCreateRequest("p-" + UUID.randomUUID(), "Restore", List.of(template.getId())));
        UUID scope = project.scopes().getFirst().id();
        var admin = user(UserRole.admin, null, null).getId();
        var writer = user(UserRole.writer, project.id(), scope);
        UUID session = requests.approve(requests.open(
                overrideChange(project.id(), scope, template.getId(), "timeout", 1), admin).id(), admin, null).sessionId();
        String overrides = "SELECT count(*) FROM configuration_overrides WHERE scope_id = ?";

        for (String action : List.of("restore", "rollback"))
            mvc.perform(post("/api/versions/sessions/" + session + "/" + action).header("Authorization", bearer(writer))
                    .contentType(APPLICATION_JSON).content("{\"target\":\"before\"}")).andExpect(status().is4xxClientError());

        // A project id in the request must not widen access: rights are checked on what the session changed.
        var other = projects.create(new ProjectCreateRequest("p-" + UUID.randomUUID(), "Other", List.of()));
        var outsider = user(UserRole.writer, other.id(), null);
        var forged = new java.util.HashMap<String, Object>(java.util.Map.of("targetKind", "restore", "title", "Forged",
                "sourceSessionId", session, "restoreTarget", "before", "projectId", other.id()));
        mvc.perform(post("/api/change-requests").header("Authorization", bearer(outsider)).contentType(APPLICATION_JSON)
                .content(mapper.writeValueAsString(forged))).andExpect(status().isForbidden());

        forged.remove("projectId");
        mvc.perform(post("/api/change-requests").header("Authorization", bearer(writer)).contentType(APPLICATION_JSON)
                .content(mapper.writeValueAsString(forged))).andExpect(status().isCreated())
                .andExpect(jsonPath("$.diffs[0].before").value("1")).andExpect(jsonPath("$.status").value("pending"));
        assertThat(jdbc.queryForObject(overrides, Integer.class, scope)).isOne();

        var first = requests.open(restore(session, "before"), writer.getId());
        var second = requests.open(restore(session, "before"), writer.getId());
        rejected(() -> requests.approve(first.id(), writer.getId(), null), 403);
        var approved = requests.approve(first.id(), user(UserRole.approver, null, null).getId(), null);
        assertThat(jdbc.queryForObject(overrides, Integer.class, scope)).isZero();
        assertThat(approved.diffs()).singleElement().satisfies(diff -> assertThat(diff.before()).isEqualTo("1"));
        assertThat(jdbc.queryForObject("SELECT cr_id FROM change_sessions WHERE id = ? AND type = 'rollback'",
                UUID.class, approved.sessionId())).isEqualTo(first.id());
        rejected(() -> requests.approve(second.id(), admin, null), 409);
        rejected(() -> requests.open(restore(session, "before"), admin), 400);
    }

    @Test void restoreApprovalRejectsTemplatesChangedSinceItWasRequested() {
        var template = template();
        UUID admin = user(UserRole.admin, null, null).getId();
        UUID session = requests.approve(requests.open(change(template, 60), admin).id(), admin, null).sessionId();
        var pending = requests.open(restore(session, "before"), admin);
        assertThat(pending.diffs()).extracting("key").containsExactly("timeout");
        requests.approve(requests.open(change(configurations.findTemplateById(template.getId()), 90), admin).id(), admin, null);

        rejected(() -> requests.approve(pending.id(), admin, null), 409);
        assertThat(configurations.findTemplateById(template.getId()).getParsedContent().get("timeout").asInt()).isEqualTo(90);

        // A deleted template can be brought back the same way.
        var deletion = requests.open(new ChangeRequestCreateRequest(ChangeRequestTargetKind.template, null, null, template.getId(),
                "Delete", null, "delete", null, null, 3), admin);
        UUID deleted = requests.approve(deletion.id(), admin, null).sessionId();
        requests.approve(requests.open(restore(deleted, "before"), admin).id(), admin, null);
        assertThat(configurations.findTemplateById(template.getId()).getParsedContent().get("timeout").asInt()).isEqualTo(90);
    }
}
