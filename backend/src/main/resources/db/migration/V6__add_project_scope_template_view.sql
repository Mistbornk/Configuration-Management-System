ALTER TABLE project_configuration_sources
ADD COLUMN scope_id uuid REFERENCES scopes(id);

INSERT INTO environments (env_code, env_name)
VALUES
    ('development', 'Development'),
    ('testing', 'Testing'),
    ('staging', 'Staging'),
    ('production', 'Production')
ON CONFLICT (env_code) DO UPDATE
SET env_name = EXCLUDED.env_name;

INSERT INTO sites (site_code, site_name)
VALUES
    ('factory-a', 'Factory A'),
    ('factory-b', 'Factory B'),
    ('factory-c', 'Factory C'),
    ('factory-d', 'Factory D'),
    ('factory-e', 'Factory E'),
    ('factory-f', 'Factory F'),
    ('factory-g', 'Factory G'),
    ('factory-h', 'Factory H'),
    ('factory-i', 'Factory I'),
    ('factory-j', 'Factory J'),
    ('factory-k', 'Factory K'),
    ('factory-l', 'Factory L')
ON CONFLICT (site_code) DO UPDATE
SET site_name = EXCLUDED.site_name;

INSERT INTO template_types (code, name, description)
VALUES
    ('application_config', 'Application Config', 'Application runtime and service metadata.'),
    ('database_config', 'Database Config', 'Database connectivity and pooling settings.'),
    ('cache_config', 'Cache Config', 'Cache backend and TTL settings.'),
    ('external_service_config', 'External Service Config', 'Outbound service integration settings.'),
    ('security_auth_config', 'Security / Auth Config', 'Authentication and authorization settings.'),
    ('deployment_config', 'Deployment Config', 'Deployment and resource sizing settings.')
ON CONFLICT (code) DO UPDATE
SET name = EXCLUDED.name,
    description = EXCLUDED.description;

INSERT INTO configurations (name, format, raw_content, parsed_content, kind, template_type_id, status)
SELECT seed.name,
       'json',
       seed.raw_content,
       seed.raw_content::jsonb,
       'template',
       tt.id,
       'active'
FROM (
    VALUES
        ('application-config-ai-dev.json', 'application_config', '{"serviceName":"ai-agent","port":8081,"logLevel":"DEBUG","timezone":"Asia/Taipei","contextPath":"/api/agent","requestTimeoutMs":6000,"maxPageSize":50,"featureFlags":{"enableOrderValidation":false}}'),
        ('application-config-ai-testing.json', 'application_config', '{"serviceName":"ai-agent","port":8082,"logLevel":"DEBUG","timezone":"Asia/Taipei","contextPath":"/api/agent","requestTimeoutMs":5500,"maxPageSize":80,"featureFlags":{"enableOrderValidation":false}}'),
        ('application-config-ai-staging.json', 'application_config', '{"serviceName":"ai-agent","port":8080,"logLevel":"INFO","timezone":"Asia/Taipei","contextPath":"/api/agent","requestTimeoutMs":4500,"maxPageSize":120,"featureFlags":{"enableOrderValidation":true}}'),
        ('application-config-ai-prod.json', 'application_config', '{"serviceName":"ai-agent","port":8080,"logLevel":"ERROR","timezone":"Asia/Taipei","contextPath":"/api/agent","requestTimeoutMs":3000,"maxPageSize":200,"featureFlags":{"enableOrderValidation":true}}'),

        ('database-config-ai-dev.json', 'database_config', '{"host":"ai-db.dev.internal","port":5432,"databaseName":"ai_agent_dev","username":"ai_agent","sslEnabled":false,"connectionTimeoutMs":30000,"pool":{"minIdle":2,"maxSize":10}}'),
        ('database-config-ai-testing.json', 'database_config', '{"host":"ai-db.testing.internal","port":5432,"databaseName":"ai_agent_testing","username":"ai_agent","sslEnabled":false,"connectionTimeoutMs":25000,"pool":{"minIdle":3,"maxSize":14}}'),
        ('database-config-ai-staging.json', 'database_config', '{"host":"ai-db.staging.internal","port":5432,"databaseName":"ai_agent_staging","username":"ai_agent","sslEnabled":true,"connectionTimeoutMs":20000,"pool":{"minIdle":5,"maxSize":20}}'),
        ('database-config-ai-prod.json', 'database_config', '{"host":"ai-db.prod.internal","port":5432,"databaseName":"ai_agent","username":"ai_agent","sslEnabled":true,"connectionTimeoutMs":10000,"pool":{"minIdle":10,"maxSize":50}}'),

        ('cache-config-ai-dev.json', 'cache_config', '{"provider":"redis","host":"redis.dev.internal","port":6379,"ttlSeconds":300,"keyPrefix":"ai:dev","clusterEnabled":false,"maxEntries":10000,"evictionPolicy":"allkeys-lru"}'),
        ('cache-config-ai-testing.json', 'cache_config', '{"provider":"redis","host":"redis.testing.internal","port":6379,"ttlSeconds":420,"keyPrefix":"ai:testing","clusterEnabled":false,"maxEntries":25000,"evictionPolicy":"allkeys-lru"}'),
        ('cache-config-ai-staging.json', 'cache_config', '{"provider":"redis","host":"redis.staging.internal","port":6379,"ttlSeconds":600,"keyPrefix":"ai:staging","clusterEnabled":false,"maxEntries":50000,"evictionPolicy":"volatile-lru"}'),
        ('cache-config-ai-prod.json', 'cache_config', '{"provider":"redis","host":"redis.prod.internal","port":6379,"ttlSeconds":900,"keyPrefix":"ai:prod","clusterEnabled":true,"maxEntries":200000,"evictionPolicy":"volatile-ttl"}'),

        ('external-service-config-ai-dev.json', 'external_service_config', '{"paymentService":{"baseUrl":"https://model.dev.internal"},"inventoryService":{"baseUrl":"https://vector.dev.internal"},"timeoutMs":8000,"authHeaderName":"X-Service-Token","retry":{"maxAttempts":2,"backoffMs":200},"circuitBreaker":{"enabled":false,"failureThreshold":10}}'),
        ('external-service-config-ai-testing.json', 'external_service_config', '{"paymentService":{"baseUrl":"https://model.testing.internal"},"inventoryService":{"baseUrl":"https://vector.testing.internal"},"timeoutMs":7000,"authHeaderName":"X-Service-Token","retry":{"maxAttempts":2,"backoffMs":250},"circuitBreaker":{"enabled":true,"failureThreshold":9}}'),
        ('external-service-config-ai-staging.json', 'external_service_config', '{"paymentService":{"baseUrl":"https://model.staging.internal"},"inventoryService":{"baseUrl":"https://vector.staging.internal"},"timeoutMs":6000,"authHeaderName":"X-Service-Token","retry":{"maxAttempts":3,"backoffMs":300},"circuitBreaker":{"enabled":true,"failureThreshold":8}}'),
        ('external-service-config-ai-prod.json', 'external_service_config', '{"paymentService":{"baseUrl":"https://model.prod.internal"},"inventoryService":{"baseUrl":"https://vector.prod.internal"},"timeoutMs":4000,"authHeaderName":"X-Service-Token","retry":{"maxAttempts":4,"backoffMs":500},"circuitBreaker":{"enabled":true,"failureThreshold":5}}'),

        ('security-auth-config-ai-dev.json', 'security_auth_config', '{"jwt":{"issuer":"ai-agent-dev","expirationMinutes":120},"oauth":{"clientId":"ai-agent-dev-client"},"password":{"minLength":8,"requireMfa":false},"cors":{"allowedOrigins":["http://localhost:5173"]},"session":{"cookieSecure":false},"rateLimit":{"perMinute":300}}'),
        ('security-auth-config-ai-testing.json', 'security_auth_config', '{"jwt":{"issuer":"ai-agent-testing","expirationMinutes":100},"oauth":{"clientId":"ai-agent-testing-client"},"password":{"minLength":8,"requireMfa":false},"cors":{"allowedOrigins":["https://testing.agent.example.com"]},"session":{"cookieSecure":true},"rateLimit":{"perMinute":240}}'),
        ('security-auth-config-ai-staging.json', 'security_auth_config', '{"jwt":{"issuer":"ai-agent-staging","expirationMinutes":90},"oauth":{"clientId":"ai-agent-staging-client"},"password":{"minLength":10,"requireMfa":true},"cors":{"allowedOrigins":["https://staging.agent.example.com"]},"session":{"cookieSecure":true},"rateLimit":{"perMinute":180}}'),
        ('security-auth-config-ai-prod.json', 'security_auth_config', '{"jwt":{"issuer":"ai-agent-prod","expirationMinutes":60},"oauth":{"clientId":"ai-agent-prod-client"},"password":{"minLength":12,"requireMfa":true},"cors":{"allowedOrigins":["https://agent.example.com"]},"session":{"cookieSecure":true},"rateLimit":{"perMinute":120}}'),

        ('deployment-config-ai-dev.json', 'deployment_config', '{"image":{"repository":"registry.local/ai-agent","tag":"dev"},"replicas":1,"resources":{"cpu":"500m","memory":"1Gi"},"healthCheck":{"path":"/actuator/health"},"nodeSelector":{"workload":"general"},"rollingUpdate":{"maxUnavailable":1}}'),
        ('deployment-config-ai-testing.json', 'deployment_config', '{"image":{"repository":"registry.local/ai-agent","tag":"testing"},"replicas":1,"resources":{"cpu":"750m","memory":"1Gi"},"healthCheck":{"path":"/actuator/health"},"nodeSelector":{"workload":"general"},"rollingUpdate":{"maxUnavailable":1}}'),
        ('deployment-config-ai-staging.json', 'deployment_config', '{"image":{"repository":"registry.local/ai-agent","tag":"staging"},"replicas":2,"resources":{"cpu":"1000m","memory":"2Gi"},"healthCheck":{"path":"/actuator/health"},"nodeSelector":{"workload":"service"},"rollingUpdate":{"maxUnavailable":1}}'),
        ('deployment-config-ai-prod.json', 'deployment_config', '{"image":{"repository":"registry.local/ai-agent","tag":"prod"},"replicas":4,"resources":{"cpu":"2000m","memory":"4Gi"},"healthCheck":{"path":"/actuator/health"},"nodeSelector":{"workload":"critical"},"rollingUpdate":{"maxUnavailable":0}}')
) AS seed(name, type_code, raw_content)
JOIN template_types tt ON tt.code = seed.type_code
WHERE NOT EXISTS (
    SELECT 1
    FROM configurations existing
    WHERE existing.name = seed.name
      AND existing.kind = 'template'
);

INSERT INTO projects (project_code, project_name)
VALUES ('ai-agent', 'AI Agent')
ON CONFLICT (project_code) DO UPDATE
SET project_name = EXCLUDED.project_name;

INSERT INTO scopes (project_id)
SELECT p.id
FROM projects p
WHERE NOT EXISTS (
      SELECT 1
      FROM scopes existing
      WHERE existing.project_id = p.id
        AND existing.site_id IS NULL
        AND existing.environment_id IS NULL
  );

INSERT INTO scopes (project_id, site_id, environment_id)
SELECT p.id, s.id, e.id
FROM projects p
CROSS JOIN sites s
CROSS JOIN environments e
WHERE p.project_code = 'ai-agent'
  AND s.site_code IN (
      'factory-a', 'factory-b', 'factory-c', 'factory-d',
      'factory-e', 'factory-f', 'factory-g', 'factory-h',
      'factory-i', 'factory-j', 'factory-k', 'factory-l'
  )
  AND e.env_code IN ('development', 'testing', 'staging', 'production')
  AND NOT EXISTS (
      SELECT 1
      FROM scopes existing
      WHERE existing.project_id = p.id
        AND existing.site_id = s.id
        AND existing.environment_id = e.id
  );

UPDATE project_configuration_sources pcs
SET scope_id = (
    SELECT s.id
    FROM scopes s
    WHERE s.project_id = pcs.project_id
      AND s.site_id IS NULL
      AND s.environment_id IS NULL
    LIMIT 1
)
WHERE pcs.scope_id IS NULL;

ALTER TABLE project_configuration_sources
ALTER COLUMN scope_id SET NOT NULL;

ALTER TABLE project_configuration_sources
DROP CONSTRAINT IF EXISTS uq_project_configuration_sources_project_template;

ALTER TABLE project_configuration_sources
ADD CONSTRAINT uq_project_configuration_sources_scope_template
    UNIQUE (scope_id, template_config_id);

CREATE INDEX idx_project_configuration_sources_scope_priority
    ON project_configuration_sources(scope_id, priority);

INSERT INTO project_configuration_sources (project_id, scope_id, template_config_id, priority)
SELECT p.id,
       scope_row.id,
       c.id,
       selection.priority
FROM (
    VALUES
        ('development', 'application-config-ai-dev.json', 100),
        ('development', 'database-config-ai-dev.json', 110),
        ('development', 'cache-config-ai-dev.json', 120),
        ('development', 'external-service-config-ai-dev.json', 130),
        ('development', 'security-auth-config-ai-dev.json', 140),
        ('development', 'deployment-config-ai-dev.json', 150),
        ('testing', 'application-config-ai-testing.json', 100),
        ('testing', 'database-config-ai-testing.json', 110),
        ('testing', 'cache-config-ai-testing.json', 120),
        ('testing', 'external-service-config-ai-testing.json', 130),
        ('testing', 'security-auth-config-ai-testing.json', 140),
        ('testing', 'deployment-config-ai-testing.json', 150),
        ('staging', 'application-config-ai-staging.json', 100),
        ('staging', 'database-config-ai-staging.json', 110),
        ('staging', 'cache-config-ai-staging.json', 120),
        ('staging', 'external-service-config-ai-staging.json', 130),
        ('staging', 'security-auth-config-ai-staging.json', 140),
        ('staging', 'deployment-config-ai-staging.json', 150),
        ('production', 'application-config-ai-prod.json', 100),
        ('production', 'database-config-ai-prod.json', 110),
        ('production', 'cache-config-ai-prod.json', 120),
        ('production', 'external-service-config-ai-prod.json', 130),
        ('production', 'security-auth-config-ai-prod.json', 140),
        ('production', 'deployment-config-ai-prod.json', 150)
) AS selection(env_code, template_name, priority)
JOIN projects p ON p.project_code = 'ai-agent'
JOIN scopes scope_row ON scope_row.project_id = p.id
JOIN environments e ON e.id = scope_row.environment_id AND e.env_code = selection.env_code
JOIN sites s ON s.id = scope_row.site_id
JOIN configurations c ON c.name = selection.template_name AND c.kind = 'template'
ON CONFLICT (scope_id, template_config_id) DO NOTHING;
