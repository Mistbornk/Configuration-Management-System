package com.cloudnative.project;

import com.cloudnative.configuration.ConfigurationService;
import com.cloudnative.configuration.TemplateMetadataService;
import com.cloudnative.configuration.dto.TemplateResponse;
import com.cloudnative.identity.security.RoleGuard;
import com.cloudnative.project.dto.ProjectResponse;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
import java.util.List;
import java.util.UUID;

/** Bounded catalog queries; authorization is applied before LIMIT/OFFSET. */
@RestController
@RequestMapping("/api/catalog")
public class CatalogController {
    private final JdbcTemplate jdbc;
    private final RoleGuard roles;
    private final ProjectCompositionService projects;
    private final ConfigurationService configurations;
    private final TemplateMetadataService metadata;

    public CatalogController(JdbcTemplate jdbc, RoleGuard roles, ProjectCompositionService projects,
                             ConfigurationService configurations, TemplateMetadataService metadata) {
        this.jdbc = jdbc; this.roles = roles; this.projects = projects;
        this.configurations = configurations; this.metadata = metadata;
    }

    @GetMapping("/projects")
    @Transactional(readOnly = true)
    public CatalogPage<ProjectResponse> projects(@RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size, @RequestParam(defaultValue = "") String q) {
        validate(page, size);
        UUID user = roles.requireAuthenticated(roles.currentUser());
        var ids = jdbc.queryForList("""
                SELECT p.id FROM projects p
                WHERE (p.project_name ILIKE ? OR p.project_code ILIKE ?)
                  AND EXISTS (SELECT 1 FROM user_roles r WHERE r.user_id = ?
                    AND (r.role = 'admin' OR r.project_id IS NULL OR r.project_id = p.id))
                ORDER BY p.project_name, p.id LIMIT ? OFFSET ?
                """, UUID.class, "%" + q + "%", "%" + q + "%", user, size + 1, page * size);
        var items = ids.stream().limit(size).map(projects::findById).map(project -> {
            boolean full = roles.canRead(project.id(), null);
            return new ProjectResponse(project.id(), project.projectCode(), project.projectName(), project.createdAt(),
                    full ? project.templates() : List.of(), full ? project.defaultTemplateIds() : List.of(),
                    full ? project.missingTemplateTypes() : List.of(),
                    project.scopes().stream().filter(scope -> roles.canRead(project.id(), scope.id())).toList());
        }).toList();
        Long total = jdbc.queryForObject("""
                SELECT count(*) FROM projects p
                WHERE (p.project_name ILIKE ? OR p.project_code ILIKE ?)
                  AND EXISTS (SELECT 1 FROM user_roles r WHERE r.user_id = ?
                    AND (r.role = 'admin' OR r.project_id IS NULL OR r.project_id = p.id))
                """, Long.class, "%" + q + "%", "%" + q + "%", user);
        return new CatalogPage<>(items, ids.size() > size ? page + 1 : null, total);
    }

    @GetMapping("/templates")
    @Transactional(readOnly = true)
    public CatalogPage<TemplateResponse> templates(@RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size, @RequestParam(defaultValue = "") String q) {
        validate(page, size);
        roles.requireAuthenticated(roles.currentUser());
        var ids = jdbc.queryForList("""
                SELECT id FROM configurations WHERE kind = 'template' AND deleted_at IS NULL
                AND name ILIKE ? ORDER BY name, id LIMIT ? OFFSET ?
                """, UUID.class, "%" + q + "%", size + 1, page * size);
        var items = ids.stream().limit(size).map(configurations::findTemplateById).map(metadata::describe).toList();
        Long total = jdbc.queryForObject("""
                SELECT count(*) FROM configurations WHERE kind = 'template' AND deleted_at IS NULL
                AND name ILIKE ?
                """, Long.class, "%" + q + "%");
        return new CatalogPage<>(items, ids.size() > size ? page + 1 : null, total);
    }

    @GetMapping("/summary")
    @Transactional(readOnly = true)
    public CatalogSummary summary() {
        UUID user = roles.requireAuthenticated(roles.currentUser());
        Long projectCount = jdbc.queryForObject("""
                SELECT count(*) FROM projects p WHERE EXISTS (
                  SELECT 1 FROM user_roles r WHERE r.user_id = ?
                  AND (r.role = 'admin' OR r.project_id IS NULL OR r.project_id = p.id))
                """, Long.class, user);
        var typeCounts = jdbc.query("""
                SELECT t.name, count(*) AS total FROM configurations c
                JOIN template_types t ON t.id = c.template_type_id
                WHERE c.kind = 'template' AND c.deleted_at IS NULL
                GROUP BY t.id, t.name ORDER BY total DESC, t.name
                """, (row, index) -> new TypeCount(row.getString("name"), row.getLong("total")));
        return new CatalogSummary(projectCount, typeCounts.stream().mapToLong(TypeCount::value).sum(), typeCounts);
    }

    private void validate(int page, int size) {
        if (page < 0 || page > 10000 || size < 1 || size > 100)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "page must be 0..10000 and size 1..100");
    }

    public record CatalogPage<T>(List<T> items, Integer nextPage, Long total) {}
    public record TypeCount(String label, long value) {}
    public record CatalogSummary(long projects, long templates, List<TypeCount> templatesByType) {}
}
