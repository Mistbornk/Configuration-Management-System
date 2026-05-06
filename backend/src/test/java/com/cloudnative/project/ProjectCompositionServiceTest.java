package com.cloudnative.project;

import com.cloudnative.configuration.Configuration;
import com.cloudnative.configuration.ConfigurationFormat;
import com.cloudnative.configuration.ConfigurationKind;
import com.cloudnative.configuration.ConfigurationRepository;
import com.cloudnative.configuration.ConfigurationStatus;
import com.cloudnative.configuration.TemplateType;
import com.cloudnative.configuration.TemplateTypeRepository;
import com.cloudnative.identity.role.Project;
import com.cloudnative.identity.role.ProjectRepository;
import com.cloudnative.project.dto.ProjectCreateRequest;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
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
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ProjectCompositionServiceTest {
    private static final UUID PROJECT_ID = UUID.fromString("55555555-5555-5555-5555-555555555555");
    private static final UUID DB_TYPE_ID = UUID.fromString("11111111-1111-1111-1111-111111111111");
    private static final UUID LOGIN_TYPE_ID = UUID.fromString("22222222-2222-2222-2222-222222222222");
    private static final UUID DB_TEMPLATE_ID = UUID.fromString("33333333-3333-3333-3333-333333333333");
    private static final UUID DB_TEMPLATE_VARIANT_ID = UUID.fromString("44444444-4444-4444-4444-444444444444");
    private static final UUID LOGIN_TEMPLATE_ID = UUID.fromString("66666666-6666-6666-6666-666666666666");

    @Mock
    private ProjectRepository projectRepository;

    @Mock
    private ConfigurationRepository configurationRepository;

    @Mock
    private TemplateTypeRepository templateTypeRepository;

    @Mock
    private ProjectConfigurationSourceRepository sourceRepository;

    @Test
    void createsProjectWithOneTemplatePerType() {
        Project project = project("core-api", "Core API");
        Configuration dbTemplate = template(DB_TEMPLATE_ID, "db-prod.yaml", templateType(DB_TYPE_ID, "db", "DB"));
        Configuration loginTemplate = template(LOGIN_TEMPLATE_ID, "login-prod.yaml", templateType(LOGIN_TYPE_ID, "login", "Login"));

        when(projectRepository.existsByProjectCode("core-api")).thenReturn(false);
        when(projectRepository.save(any(Project.class))).thenReturn(project);
        when(configurationRepository.findAllById(List.of(DB_TEMPLATE_ID, LOGIN_TEMPLATE_ID)))
                .thenReturn(List.of(dbTemplate, loginTemplate));
        when(sourceRepository.saveAll(any())).thenAnswer(invocation -> invocation.getArgument(0));
        when(sourceRepository.findByProjectIdAndEnabledTrueOrderByPriorityAsc(PROJECT_ID))
                .thenReturn(List.of(
                        new ProjectConfigurationSource(PROJECT_ID, DB_TEMPLATE_ID, 100),
                        new ProjectConfigurationSource(PROJECT_ID, LOGIN_TEMPLATE_ID, 101)
                ));
        when(configurationRepository.findAllById(List.of(DB_TEMPLATE_ID, LOGIN_TEMPLATE_ID)))
                .thenReturn(List.of(dbTemplate, loginTemplate));
        when(templateTypeRepository.findAllByOrderByNameAsc())
                .thenReturn(List.of(dbTemplate.getTemplateType(), loginTemplate.getTemplateType()));

        var response = service().create(new ProjectCreateRequest(
                "core-api",
                "Core API",
                List.of(DB_TEMPLATE_ID, LOGIN_TEMPLATE_ID)
        ));

        assertThat(response.projectCode()).isEqualTo("core-api");
        assertThat(response.templates()).extracting("templateName")
                .containsExactly("db-prod.yaml", "login-prod.yaml");
        verify(sourceRepository).saveAll(any());
    }

    @Test
    void rejectsMultipleTemplatesForSameType() {
        TemplateType dbType = templateType(DB_TYPE_ID, "db", "DB");
        Configuration dbTemplate = template(DB_TEMPLATE_ID, "db-prod.yaml", dbType);
        Configuration dbVariant = template(DB_TEMPLATE_VARIANT_ID, "db-dev.yaml", dbType);

        when(projectRepository.existsByProjectCode("core-api")).thenReturn(false);
        when(projectRepository.save(any(Project.class))).thenReturn(project("core-api", "Core API"));
        when(configurationRepository.findAllById(List.of(DB_TEMPLATE_ID, DB_TEMPLATE_VARIANT_ID)))
                .thenReturn(List.of(dbTemplate, dbVariant));

        assertThatThrownBy(() -> service().create(new ProjectCreateRequest(
                "core-api",
                "Core API",
                List.of(DB_TEMPLATE_ID, DB_TEMPLATE_VARIANT_ID)
        )))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("only one template per template type");
    }

    private ProjectCompositionService service() {
        return new ProjectCompositionService(
                projectRepository,
                configurationRepository,
                templateTypeRepository,
                sourceRepository
        );
    }

    private Project project(String code, String name) {
        Project project = new Project(code, name);
        ReflectionTestUtils.setField(project, "id", PROJECT_ID);
        return project;
    }

    private TemplateType templateType(UUID id, String code, String name) {
        TemplateType templateType = new TemplateType(code, name, null);
        ReflectionTestUtils.setField(templateType, "id", id);
        return templateType;
    }

    private Configuration template(UUID id, String name, TemplateType type) {
        Configuration configuration = new Configuration(
                name,
                ConfigurationFormat.yaml,
                "key: value",
                new ObjectMapper().createObjectNode().put("key", "value"),
                ConfigurationKind.template,
                type,
                ConfigurationStatus.draft,
                null
        );
        ReflectionTestUtils.setField(configuration, "id", id);
        return configuration;
    }
}
