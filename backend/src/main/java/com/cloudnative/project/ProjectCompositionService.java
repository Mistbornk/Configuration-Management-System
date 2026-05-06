package com.cloudnative.project;

import com.cloudnative.configuration.Configuration;
import com.cloudnative.configuration.ConfigurationKind;
import com.cloudnative.configuration.ConfigurationRepository;
import com.cloudnative.configuration.TemplateKeyPathExtractor;
import com.cloudnative.configuration.TemplateType;
import com.cloudnative.configuration.TemplateTypeRepository;
import com.cloudnative.configuration.dto.TemplateTypeResponse;
import com.cloudnative.identity.role.Project;
import com.cloudnative.identity.role.ProjectRepository;
import com.cloudnative.identity.role.Scope;
import com.cloudnative.identity.role.ScopeRepository;
import com.cloudnative.project.dto.ProjectConfigSectionResponse;
import com.cloudnative.project.dto.ProjectCreateRequest;
import com.cloudnative.project.dto.ProjectResponse;
import com.cloudnative.project.dto.ProjectScopeConfigResponse;
import com.cloudnative.project.dto.ProjectScopeResponse;
import com.cloudnative.project.dto.ProjectTemplateSelectionRequest;
import com.cloudnative.project.dto.ProjectTemplateSelectionResponse;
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
    private final TemplateTypeRepository templateTypeRepository;
    private final ProjectConfigurationSourceRepository sourceRepository;
    private final ScopeRepository scopeRepository;
    private final TemplateKeyPathExtractor keyPathExtractor;

    public ProjectCompositionService(
            ProjectRepository projectRepository,
            ConfigurationRepository configurationRepository,
            TemplateTypeRepository templateTypeRepository,
            ProjectConfigurationSourceRepository sourceRepository,
            ScopeRepository scopeRepository,
            TemplateKeyPathExtractor keyPathExtractor
    ) {
        this.projectRepository = projectRepository;
        this.configurationRepository = configurationRepository;
        this.templateTypeRepository = templateTypeRepository;
        this.sourceRepository = sourceRepository;
        this.scopeRepository = scopeRepository;
        this.keyPathExtractor = keyPathExtractor;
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

        List<ProjectConfigurationSource> sources = sourceRepository.findByScopeIdAndEnabledTrueOrderByPriorityAsc(scopeId);
        List<UUID> templateIds = sources.stream()
                .map(ProjectConfigurationSource::getTemplateConfigId)
                .toList();

        Map<UUID, Configuration> templateById = configurationRepository.findAllById(templateIds).stream()
                .collect(Collectors.toMap(Configuration::getId, Function.identity()));

        List<ProjectConfigSectionResponse> sections = sources.stream()
                .map(source -> toConfigSection(source, templateById.get(source.getTemplateConfigId())))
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
    public ProjectResponse updateTemplates(UUID projectId, ProjectTemplateSelectionRequest request) {
        Project project = findProject(projectId);
        Scope defaultScope = scopeRepository.findFirstByProjectIdAndSiteIsNullAndEnvironmentIsNull(projectId)
                .orElseGet(() -> scopeRepository.save(new Scope(projectId)));
        replaceTemplateSelections(projectId, defaultScope.getId(), request.templateSelections());
        return toResponse(project);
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

    private List<Configuration> validateTemplateSelections(List<UUID> templateSelectionIds) {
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
            if (template == null || template.getKind() != ConfigurationKind.template) {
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

        List<ProjectScopeResponse> scopes = scopeRepository.findByProjectIdWithSiteAndEnvironment(project.getId()).stream()
                .map(scope -> ProjectScopeResponse.from(scope, sourceRepository.countByScopeIdAndEnabledTrue(scope.getId())))
                .toList();

        return new ProjectResponse(
                project.getId(),
                project.getProjectCode(),
                project.getProjectName(),
                project.getCreatedAt(),
                selections,
                missingTypes,
                scopes
        );
    }

    private ProjectConfigSectionResponse toConfigSection(ProjectConfigurationSource source, Configuration template) {
        if (template == null) {
            return null;
        }

        return new ProjectConfigSectionResponse(
                template.getId(),
                template.getName(),
                TemplateTypeResponse.from(template.getTemplateType()),
                template.getFormat(),
                template.getStatus(),
                template.getRawContent(),
                template.getParsedContent(),
                keyPathExtractor.leafPaths(template.getParsedContent()),
                source.getPriority()
        );
    }
}
