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

    private UserAccount user(UserRole role, UUID project, UUID scope) {
        var user = users.saveAndFlush(new UserAccount("user-" + UUID.randomUUID(), "unused-test-hash"));
        roles.saveAndFlush(new UserRoleAssignment(user, role, project, scope));
        return user;
    }
    private String bearer(UserAccount user) { return "Bearer " + tokens.generateToken(user.getId(), user.getUsername()); }
    private Configuration template() {
        var type = types.saveAndFlush(new TemplateType("t-" + UUID.randomUUID(), "Workflow", null));
        return configurations.createTemplate(new TemplateCreateRequest("workflow-" + UUID.randomUUID(),
                ConfigurationFormat.json, "{\"timeout\":30,\"password\":\"private-value\"}", type.getId(), null));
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
        mvc.perform(put("/api/projects/" + project.id() + "/templates").header("Authorization", bearer(writer))
                .contentType(APPLICATION_JSON).content("{\"templateSelections\":[\"" + template.getId() + "\"]}"))
                .andExpect(status().isOk());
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
}
