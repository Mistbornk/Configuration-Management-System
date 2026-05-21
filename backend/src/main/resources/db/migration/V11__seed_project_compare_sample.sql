INSERT INTO projects (project_code, project_name)
VALUES ('ai-support-portal', 'AI Support Portal')
ON CONFLICT (project_code) DO UPDATE
SET project_name = EXCLUDED.project_name;

INSERT INTO scopes (project_id, site_id, environment_id)
SELECT p.id, s.id, e.id
FROM projects p
CROSS JOIN sites s
CROSS JOIN environments e
WHERE p.project_code = 'ai-support-portal'
  AND s.site_code IN ('factory-a', 'factory-b', 'factory-c', 'factory-d')
  AND e.env_code IN ('development', 'production')
  AND NOT EXISTS (
      SELECT 1
      FROM scopes existing
      WHERE existing.project_id = p.id
        AND existing.site_id = s.id
        AND existing.environment_id = e.id
  );

INSERT INTO project_configuration_sources (project_id, scope_id, template_config_id, priority)
SELECT p.id,
       scope_row.id,
       c.id,
       selection.priority
FROM (
    VALUES
        ('development', 'application-config-ai-dev.json', 100),
        ('development', 'database-config-ai-staging.json', 110),
        ('development', 'cache-config-ai-dev.json', 120),
        ('development', 'external-service-config-ai-testing.json', 130),
        ('development', 'security-auth-config-ai-dev.json', 140),

        ('production', 'application-config-ai-prod.json', 100),
        ('production', 'database-config-ai-prod.json', 110),
        ('production', 'cache-config-ai-staging.json', 120),
        ('production', 'external-service-config-ai-prod.json', 130),
        ('production', 'security-auth-config-ai-staging.json', 140),
        ('production', 'deployment-config-ai-staging.json', 150)
) AS selection(env_code, template_name, priority)
JOIN projects p ON p.project_code = 'ai-support-portal'
JOIN scopes scope_row ON scope_row.project_id = p.id
JOIN environments e ON e.id = scope_row.environment_id AND e.env_code = selection.env_code
JOIN sites s ON s.id = scope_row.site_id
JOIN configurations c ON c.name = selection.template_name AND c.kind = 'template'
ON CONFLICT (scope_id, template_config_id) DO NOTHING;
