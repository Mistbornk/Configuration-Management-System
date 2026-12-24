package com.cloudnative.project;

import com.cloudnative.configuration.Configuration;
import com.cloudnative.configuration.ConfigurationKind;
import com.cloudnative.configuration.ConfigurationRepository;
import com.cloudnative.configuration.SecretMaskingService;
import com.cloudnative.configuration.TemplateKeyPathExtractor;
import com.cloudnative.configuration.TemplateType;
import com.cloudnative.configuration.TemplateTypeRepository;
import com.cloudnative.configuration.dto.TemplateImpactResponse;
import com.cloudnative.configuration.dto.TemplateTypeResponse;
import com.cloudnative.identity.role.Environment;
import com.cloudnative.identity.role.EnvironmentRepository;
import com.cloudnative.identity.role.Project;
import com.cloudnative.identity.role.ProjectRepository;
import com.cloudnative.identity.role.Scope;
import com.cloudnative.identity.role.ScopeRepository;
import com.cloudnative.identity.role.Site;
import com.cloudnative.identity.role.SiteRepository;
import com.cloudnative.project.dto.ProjectConfigSectionResponse;
import com.cloudnative.project.dto.ProjectCreateRequest;
import com.cloudnative.project.dto.ProjectResponse;
import com.cloudnative.project.dto.ProjectScopeConfigResponse;
import com.cloudnative.project.dto.ProjectScopeResponse;
import com.cloudnative.project.dto.ProjectCloneRequest;
import com.cloudnative.project.dto.ProjectScopeCreateRequest;
import com.cloudnative.project.dto.ProjectTemplateSelectionResponse;
import com.cloudnative.project.dto.ProjectUpdateRequest;
import com.cloudnative.project.dto.OverrideResponse;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

import static org.springframework.http.HttpStatus.BAD_REQUEST;
import static org.springframework.http.HttpStatus.CONFLICT;
import static org.springframework.http.HttpStatus.NOT_FOUND;

@Service
public class ProjectCompositionService {
    private final ProjectRepository projectRepository;
    private final ConfigurationRepository configurationRepository;
    private final ConfigurationOverrideRepository overrideRepository;
    private final TemplateTypeRepository templateTypeRepository;
    private final ProjectConfigurationSourceRepository sourceRepository;
    private final ScopeRepository scopeRepository;
    private final SiteRepository siteRepository;
    private final EnvironmentRepository environmentRepository;
    private final TemplateKeyPathExtractor keyPathExtractor;
    private final SecretMaskingService secretMaskingService;
    private final JdbcTemplate jdbcTemplate;

    public ProjectCompositionService(
            ProjectRepository projectRepository,
            ConfigurationRepository configurationRepository,
            ConfigurationOverrideRepository overrideRepository,
            TemplateTypeRepository templateTypeRepository,
            ProjectConfigurationSourceRepository sourceRepository,
            ScopeRepository scopeRepository,
            SiteRepository siteRepository,
            EnvironmentRepository environmentRepository,
            TemplateKeyPathExtractor keyPathExtractor,
            SecretMaskingService secretMaskingService,
            JdbcTemplate jdbcTemplate
    ) {
        this.projectRepository = projectRepository;
        this.configurationRepository = configurationRepository;
        this.overrideRepository = overrideRepository;
        this.templateTypeRepository = templateTypeRepository;
        this.sourceRepository = sourceRepository;
        this.scopeRepository = scopeRepository;
        this.siteRepository = siteRepository;
        this.environmentRepository = environmentRepository;
        this.keyPathExtractor = keyPathExtractor;
        this.secretMaskingService = secretMaskingService;
        this.jdbcTemplate = jdbcTemplate;
    }

    @Transactional(readOnly = true)
    public List<ProjectResponse> findAll() {
        return projectRepository.findAllByOrderByProjectNameAsc().stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public ProjectResponse findById(UUID id) {
        return toResponse(findProject(id));
    }

    @Transactional(readOnly = true)
    public ProjectScopeConfigResponse findScopeConfig(UUID projectId, UUID scopeId) {
        Project project = findProject(projectId);
        Scope scope = scopeRepository.findByIdAndProjectIdWithSiteAndEnvironment(scopeId, projectId)
                .orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Project scope not found"));

        List<ProjectConfigurationSource> sources = effectiveSources(projectId, scopeId);
        List<UUID> templateIds = sources.stream()
                .map(ProjectConfigurationSource::getTemplateConfigId)
                .toList();

        Map<UUID, Configuration> templateById = configurationRepository.findAllById(templateIds).stream()
                .collect(Collectors.toMap(Configuration::getId, Function.identity()));
        List<ConfigurationOverride> activeOverrides =
                overrideRepository.findByProjectIdAndScopeIdAndIsDeletedFalse(projectId, scopeId);

        List<ProjectConfigSectionResponse> sections = sources.stream()
                .map(source -> toConfigSection(
                        source,
                        templateById.get(source.getTemplateConfigId()),
                        activeOverrides))
                .filter(section -> section != null)
                .toList();

        return new ProjectScopeConfigResponse(
                project.getId(),
                project.getProjectCode(),
                project.getProjectName(),
                ProjectScopeResponse.from(scope, sources.size()),
                sections
        );
    }

    @Transactional(readOnly = true)
    public List<TemplateImpactResponse> findTemplateImpact(UUID templateId) {
        configurationRepository.findByIdAndKind(templateId, ConfigurationKind.template)
                .orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Template not found"));

        return jdbcTemplate.query(
                """
                SELECT p.id AS project_id,
                       p.project_code,
                       p.project_name,
                       s.id AS scope_id,
                       site.id AS site_id,
                       site.site_code,
                       COALESCE(site.site_name, 'Global') AS site_name,
                       env.id AS environment_id,
                       env.env_code,
                       COALESCE(env.env_name, 'Default') AS environment_name,
                       pcs.priority,
                       COALESCE(override_counts.override_count, 0) AS override_count
                FROM project_configuration_sources pcs
                JOIN projects p ON p.id = pcs.project_id
                JOIN scopes source_scope ON source_scope.id = pcs.scope_id
                JOIN scopes s ON s.project_id = pcs.project_id
                    AND (s.id = pcs.scope_id
                        OR (source_scope.site_id IS NULL AND source_scope.environment_id IS NULL
                            AND NOT EXISTS (
                                SELECT 1 FROM project_configuration_sources own
                                WHERE own.scope_id = s.id AND own.enabled = true)))
                LEFT JOIN sites site ON site.id = s.site_id
                LEFT JOIN environments env ON env.id = s.environment_id
                LEFT JOIN (
                    SELECT project_id, scope_id, template_config_id, COUNT(*) AS override_count
                    FROM configuration_overrides
                    WHERE is_deleted = false
                    GROUP BY project_id, scope_id, template_config_id
                ) override_counts ON override_counts.project_id = pcs.project_id
                    AND override_counts.scope_id = s.id
                    AND override_counts.template_config_id = pcs.template_config_id
                WHERE pcs.template_config_id = ?
                  AND pcs.enabled = true
                ORDER BY p.project_name ASC,
                         COALESCE(site.site_name, 'Global') ASC,
                         CASE COALESCE(env.env_name, 'Default')
                             WHEN 'Development' THEN 1
                             WHEN 'Testing' THEN 2
                             WHEN 'Staging' THEN 3
                             WHEN 'Production' THEN 4
                             ELSE 99
                         END,
                         pcs.priority ASC
                """,
                (rs, rowNum) -> new TemplateImpactResponse(
                        rs.getObject("project_id", UUID.class),
                        rs.getString("project_code"),
                        rs.getString("project_name"),
                        rs.getObject("scope_id", UUID.class),
                        rs.getObject("site_id", UUID.class),
                        rs.getString("site_code"),
                        rs.getString("site_name"),
                        rs.getObject("environment_id", UUID.class),
                        rs.getString("env_code"),
                        rs.getString("environment_name"),
                        rs.getInt("priority"),
                        rs.getInt("override_count") > 0,
                        rs.getInt("override_count")
                ),
                templateId
        );
    }

    @Transactional
    public ProjectResponse create(ProjectCreateRequest request) {
        if (projectRepository.existsByProjectCode(request.projectCode())) {
            throw new ResponseStatusException(CONFLICT, "Project code already exists");
        }

        Project project = projectRepository.save(new Project(request.projectCode(), request.projectName()));
        Scope defaultScope = scopeRepository.save(new Scope(project.getId()));
        replaceTemplateSelections(project.getId(), defaultScope.getId(), request.templateSelections());
        return toResponse(project);
    }

    @Transactional
    public ProjectResponse update(UUID projectId, ProjectUpdateRequest request) {
        Project project = findProject(projectId);

        String trimmedCode = request.projectCode() == null ? null : request.projectCode().trim();
        String trimmedName = request.projectName() == null ? null : request.projectName().trim();

        if (trimmedCode != null) {
            if (trimmedCode.isEmpty()) {
                throw new ResponseStatusException(BAD_REQUEST, "projectCode must not be blank");
            }
            if (projectRepository.existsByProjectCodeAndIdNot(trimmedCode, projectId)) {
                throw new ResponseStatusException(CONFLICT, "Project code already exists");
            }
        }

        if (trimmedName != null && trimmedName.isEmpty()) {
            throw new ResponseStatusException(BAD_REQUEST, "projectName must not be blank");
        }

        project.rename(trimmedCode, trimmedName);
        return toResponse(project);
    }

    @Transactional
    public ProjectResponse cloneProject(UUID sourceProjectId, ProjectCloneRequest request) {
        String code = request.projectCode().trim();
        String name = request.projectName().trim();

        if (projectRepository.existsByProjectCode(code)) {
            throw new ResponseStatusException(CONFLICT, "Project code already exists");
        }

        findProject(sourceProjectId);
        Scope pickedSourceScope = scopeRepository.findByIdAndProjectIdWithSiteAndEnvironment(
                request.sourceScopeId(), sourceProjectId
        ).orElseThrow(() -> new ResponseStatusException(BAD_REQUEST, "sourceScopeId does not belong to source project"));

        validateTemplateSelections(request.templateSelections());

        Project newProject = projectRepository.save(new Project(code, name));
        Scope newDefaultScope = scopeRepository.save(new Scope(newProject.getId()));
        replaceTemplateSelections(newProject.getId(), newDefaultScope.getId(), request.templateSelections());

        List<Scope> sourceScopes = scopeRepository.findByProjectIdWithSiteAndEnvironment(sourceProjectId);
        for (Scope sourceScope : sourceScopes) {
            if (sourceScope.getSite() == null && sourceScope.getEnvironment() == null) {
                continue;
            }

            Scope newScope = scopeRepository.save(
                    new Scope(newProject.getId(), sourceScope.getSite(), sourceScope.getEnvironment())
            );

            List<UUID> templateIds;
            if (sourceScope.getId().equals(pickedSourceScope.getId())) {
                templateIds = request.templateSelections();
            } else {
                templateIds = effectiveSources(sourceProjectId, sourceScope.getId()).stream()
                        .map(ProjectConfigurationSource::getTemplateConfigId)
                        .toList();
            }

            if (!templateIds.isEmpty()) {
                replaceTemplateSelections(newProject.getId(), newScope.getId(), templateIds);
            }
        }

        return toResponse(newProject);
    }

    @Transactional
    public ProjectResponse addScope(UUID projectId, ProjectScopeCreateRequest request) {
        Project project = findProject(projectId);

        Site site = siteRepository.findById(request.siteId())
                .orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Site not found"));
        Environment environment = environmentRepository.findById(request.environmentId())
                .orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Environment not found"));

        if (scopeRepository.existsByProjectIdAndSiteIdAndEnvironmentId(projectId, site.getId(), environment.getId())) {
            throw new ResponseStatusException(CONFLICT, "Scope for that factory and environment already exists");
        }

        scopeRepository.save(new Scope(projectId, site, environment));
        return toResponse(project);
    }

    @Transactional
    public ProjectResponse removeScope(UUID projectId, UUID scopeId) {
        Project project = findProject(projectId);
        Scope scope = scopeRepository.findByIdAndProjectIdWithSiteAndEnvironment(scopeId, projectId)
                .orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Project scope not found"));

        if (scope.getSite() == null && scope.getEnvironment() == null) {
            throw new ResponseStatusException(BAD_REQUEST, "Default project scope cannot be removed");
        }

        rejectWhenHistoryExists("scope_id", scopeId, "Scope");
        jdbcTemplate.update("DELETE FROM rendered_configs WHERE scope_id = ?", scopeId);
        jdbcTemplate.update("DELETE FROM configuration_overrides WHERE scope_id = ?", scopeId);
        jdbcTemplate.update("DELETE FROM user_roles WHERE scope_id = ?", scopeId);
        sourceRepository.deleteByScopeId(scopeId);
        scopeRepository.delete(scope);
        return toResponse(project);
    }

    @Transactional
    public void delete(UUID projectId) {
        Project project = findProject(projectId);

        rejectWhenHistoryExists("project_id", projectId, "Project");
        jdbcTemplate.update("DELETE FROM rendered_configs WHERE project_id = ?", projectId);
        jdbcTemplate.update("DELETE FROM configuration_overrides WHERE project_id = ?", projectId);
        jdbcTemplate.update("DELETE FROM user_roles WHERE project_id = ?", projectId);
        sourceRepository.deleteByProjectId(projectId);
        scopeRepository.deleteByProjectId(projectId);
        projectRepository.delete(project);
    }

    /** The templates of the default scope, which scopes without their own selections inherit. */
    @Transactional(readOnly = true)
    public List<UUID> findDefaultTemplateIds(UUID projectId) {
        findProject(projectId);
        return scopeRepository.findFirstByProjectIdAndSiteIsNullAndEnvironmentIsNull(projectId)
                .map(scope -> sourceRepository.findByScopeIdAndEnabledTrueOrderByPriorityAsc(scope.getId()).stream()
                        .map(ProjectConfigurationSource::getTemplateConfigId)
                        .toList())
                .orElse(List.of());
    }

    /** Same as {@link #findDefaultTemplateIds}, keeping others from changing them until the transaction ends. */
    @Transactional
    public List<UUID> findDefaultTemplateIdsForUpdate(UUID projectId) {
        scopeRepository.findFirstByProjectIdAndSiteIsNullAndEnvironmentIsNull(projectId)
                .ifPresent(scope -> scopeRepository.findLockedById(scope.getId()));
        return findDefaultTemplateIds(projectId);
    }

    /** Applies an approved selection. Only change requests call this; there is no direct way to change it. */
    @Transactional
    public void applyDefaultTemplates(UUID projectId, List<UUID> templateIds) {
        findProject(projectId);
        Scope defaultScope = scopeRepository.findFirstByProjectIdAndSiteIsNullAndEnvironmentIsNull(projectId)
                .orElseGet(() -> scopeRepository.save(new Scope(projectId)));
        replaceTemplateSelections(projectId, defaultScope.getId(), templateIds);
    }

    /** Change requests and override history are audit records, so what they refer to must stay. */
    private void rejectWhenHistoryExists(String column, UUID id, String label) {
        Boolean referenced = jdbcTemplate.queryForObject(
                "SELECT EXISTS (SELECT 1 FROM change_requests WHERE " + column + " = ?) "
                        + "OR EXISTS (SELECT 1 FROM configuration_override_history WHERE " + column + " = ?)",
                Boolean.class, id, id);
        if (Boolean.TRUE.equals(referenced)) {
            throw new ResponseStatusException(CONFLICT,
                    label + " has change requests or version history and cannot be deleted");
        }
    }

    /** A scope without its own selections inherits those of the project's default scope. */
    private List<ProjectConfigurationSource> effectiveSources(UUID projectId, UUID scopeId) {
        List<ProjectConfigurationSource> own =
                sourceRepository.findByScopeIdAndEnabledTrueOrderByPriorityAsc(scopeId);
        if (!own.isEmpty()) {
            return own;
        }
        return scopeRepository.findFirstByProjectIdAndSiteIsNullAndEnvironmentIsNull(projectId)
                .filter(defaultScope -> !defaultScope.getId().equals(scopeId))
                .map(defaultScope -> sourceRepository
                        .findByScopeIdAndEnabledTrueOrderByPriorityAsc(defaultScope.getId()))
                .orElse(own);
    }

    private Project findProject(UUID id) {
        return projectRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Project not found"));
    }

    private void replaceTemplateSelections(UUID projectId, UUID scopeId, List<UUID> templateSelectionIds) {
        List<Configuration> templates = validateTemplateSelections(templateSelectionIds);

        sourceRepository.deleteByScopeId(scopeId);
        List<ProjectConfigurationSource> sources = new ArrayList<>();
        for (int index = 0; index < templates.size(); index++) {
            sources.add(new ProjectConfigurationSource(projectId, scopeId, templates.get(index).getId(), 100 + index));
        }
        sourceRepository.saveAll(sources);
    }

    public List<Configuration> validateTemplateSelections(List<UUID> templateSelectionIds) {
        if (templateSelectionIds == null || templateSelectionIds.isEmpty()) {
            return List.of();
        }

        Set<UUID> seenIds = new HashSet<>();
        for (UUID templateId : templateSelectionIds) {
            if (!seenIds.add(templateId)) {
                throw new ResponseStatusException(BAD_REQUEST, "Duplicate template selection is not allowed");
            }
        }

        Map<UUID, Configuration> foundTemplates = configurationRepository.findAllById(templateSelectionIds).stream()
                .collect(Collectors.toMap(Configuration::getId, Function.identity()));

        List<Configuration> orderedTemplates = new ArrayList<>();
        Set<UUID> seenTypeIds = new HashSet<>();
        for (UUID templateId : templateSelectionIds) {
            Configuration template = foundTemplates.get(templateId);
            if (template == null || template.getKind() != ConfigurationKind.template || template.isDeleted()) {
                throw new ResponseStatusException(BAD_REQUEST, "templateSelections contains an invalid template id");
            }

            TemplateType templateType = template.getTemplateType();
            if (templateType == null) {
                throw new ResponseStatusException(BAD_REQUEST, "Selected template has no template type");
            }

            if (!seenTypeIds.add(templateType.getId())) {
                throw new ResponseStatusException(BAD_REQUEST, "Project can select only one template per template type");
            }

            orderedTemplates.add(template);
        }

        return orderedTemplates;
    }

    private ProjectResponse toResponse(Project project) {
        List<ProjectConfigurationSource> sources = sourceRepository.findByProjectIdAndEnabledTrueOrderByPriorityAsc(project.getId());
        Map<UUID, ProjectConfigurationSource> firstSourceByTemplateId = sources.stream()
                .collect(Collectors.toMap(
                        ProjectConfigurationSource::getTemplateConfigId,
                        Function.identity(),
                        (first, duplicate) -> first,
                        LinkedHashMap::new
                ));

        Map<UUID, Configuration> templateById = configurationRepository.findAllById(firstSourceByTemplateId.keySet()).stream()
                .collect(Collectors.toMap(Configuration::getId, Function.identity()));

        List<ProjectTemplateSelectionResponse> selections = firstSourceByTemplateId.entrySet().stream()
                .map(entry -> {
                    Configuration template = templateById.get(entry.getKey());
                    if (template == null) {
                        return null;
                    }
                    return new ProjectTemplateSelectionResponse(
                            template.getId(),
                            template.getName(),
                            TemplateTypeResponse.from(template.getTemplateType()),
                            entry.getValue().getPriority()
                    );
                })
                .filter(selection -> selection != null)
                .toList();

        Set<UUID> selectedTypeIds = selections.stream()
                .map(ProjectTemplateSelectionResponse::templateType)
                .filter(type -> type != null)
                .map(TemplateTypeResponse::id)
                .collect(Collectors.toSet());

        List<TemplateTypeResponse> missingTypes = templateTypeRepository.findAllByOrderByNameAsc().stream()
                .filter(type -> !selectedTypeIds.contains(type.getId()))
                .map(TemplateTypeResponse::from)
                .toList();

        List<Scope> projectScopes = scopeRepository.findByProjectIdWithSiteAndEnvironment(project.getId());
        Map<UUID, List<UUID>> templateIdsByScope = sources.stream().collect(Collectors.groupingBy(
                ProjectConfigurationSource::getScopeId,
                Collectors.mapping(ProjectConfigurationSource::getTemplateConfigId, Collectors.toList())));
        List<UUID> defaultTemplateIds = projectScopes.stream()
                .filter(scope -> scope.getSite() == null && scope.getEnvironment() == null)
                .findFirst()
                .map(scope -> templateIdsByScope.getOrDefault(scope.getId(), List.of()))
                .orElse(List.of());
        List<ProjectScopeResponse> scopes = projectScopes.stream()
                .map(scope -> ProjectScopeResponse.from(scope,
                        templateIdsByScope.getOrDefault(scope.getId(), defaultTemplateIds).size()))
                .toList();

        return new ProjectResponse(
                project.getId(),
                project.getProjectCode(),
                project.getProjectName(),
                project.getCreatedAt(),
                selections,
                defaultTemplateIds,
                missingTypes,
                scopes
        );
    }

    private ProjectConfigSectionResponse toConfigSection(
            ProjectConfigurationSource source,
            Configuration template,
            List<ConfigurationOverride> activeOverrides
    ) {
        if (template == null) {
            return null;
        }
        List<String> keyPaths = keyPathExtractor.leafPaths(template.getParsedContent());
        Set<String> keyPathSet = new HashSet<>(keyPaths);
        List<OverrideResponse> sectionOverrides = activeOverrides.stream()
                .filter(override -> template.getId().equals(override.getTemplateConfigId()))
                .filter(override -> keyPathSet.contains(override.getConfigKey()))
                .map(this::toMaskedOverrideResponse)
                .toList();

        return new ProjectConfigSectionResponse(
                template.getId(),
                template.getName(),
                template.getVersion(),
                TemplateTypeResponse.from(template.getTemplateType()),
                template.getFormat(),
                template.getStatus(),
                secretMaskingService.maskRawContent(template.getFormat(), template.getParsedContent()),
                secretMaskingService.mask(template.getParsedContent()),
                keyPaths,
                source.getPriority(),
                sectionOverrides
        );
    }

    private OverrideResponse toMaskedOverrideResponse(ConfigurationOverride override) {
        return new OverrideResponse(
                override.getId(),
                override.getProjectId(),
                override.getScopeId(),
                override.getTemplateConfigId(),
                override.getConfigKey(),
                secretMaskingService.maskValueForKey(override.getConfigKey(), override.getValue()),
                override.isDeleted(),
                override.getCreatedBy(),
                override.getCreatedAt()
        );
    }
}
