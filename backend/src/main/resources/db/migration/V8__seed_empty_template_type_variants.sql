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
        ('general-platform-standard.json', 'general', '{"organization":"cloud-native-platform","ownerTeam":"platform-engineering","region":"ap-east","timezone":"Asia/Taipei","supportTier":"business-critical","changeWindow":"Sun 02:00-04:00","observability":{"metricsEnabled":true,"traceSampleRate":0.25},"compliance":{"dataClass":"internal","retentionDays":365}}'),
        ('general-factory-standard.json', 'general', '{"organization":"factory-operations","ownerTeam":"site-reliability","region":"ap-east","timezone":"Asia/Taipei","supportTier":"standard","changeWindow":"Sat 01:00-03:00","observability":{"metricsEnabled":true,"traceSampleRate":0.1},"compliance":{"dataClass":"confidential","retentionDays":180}}'),

        ('db-primary-postgres-prod.json', 'db', '{"engine":"postgresql","host":"postgres-primary.prod.internal","port":5432,"databaseName":"core_service","schema":"public","username":"app_rw","sslMode":"require","pool":{"minIdle":10,"maxSize":60,"connectionTimeoutMs":10000,"idleTimeoutMs":300000},"backup":{"enabled":true,"retentionDays":30}}'),
        ('db-reporting-postgres-prod.json', 'db', '{"engine":"postgresql","host":"postgres-reporting.prod.internal","port":5432,"databaseName":"reporting","schema":"analytics","username":"report_ro","sslMode":"require","pool":{"minIdle":4,"maxSize":24,"connectionTimeoutMs":15000,"idleTimeoutMs":300000},"backup":{"enabled":true,"retentionDays":14}}'),
        ('db-factory-mysql-standard.json', 'db', '{"engine":"mysql","host":"mysql-factory.internal","port":3306,"databaseName":"factory_config","schema":"factory","username":"factory_app","sslMode":"preferred","pool":{"minIdle":5,"maxSize":30,"connectionTimeoutMs":12000,"idleTimeoutMs":240000},"backup":{"enabled":true,"retentionDays":21}}'),

        ('agent-runtime-standard.json', 'agent', '{"agentName":"operations-agent","modelProvider":"internal-llm-gateway","modelName":"ops-assistant-v1","maxConcurrentJobs":12,"jobTimeoutSeconds":300,"memoryLimitMb":2048,"toolPolicy":{"allowExternalCalls":false,"allowFileAccess":true},"logging":{"level":"INFO","redactSensitiveData":true}}'),
        ('agent-runtime-high-throughput.json', 'agent', '{"agentName":"batch-analysis-agent","modelProvider":"internal-llm-gateway","modelName":"analysis-agent-v2","maxConcurrentJobs":40,"jobTimeoutSeconds":600,"memoryLimitMb":8192,"toolPolicy":{"allowExternalCalls":true,"allowFileAccess":true},"logging":{"level":"WARN","redactSensitiveData":true}}'),
        ('agent-runtime-development.json', 'agent', '{"agentName":"developer-sandbox-agent","modelProvider":"internal-llm-gateway","modelName":"sandbox-agent-v1","maxConcurrentJobs":4,"jobTimeoutSeconds":900,"memoryLimitMb":4096,"toolPolicy":{"allowExternalCalls":true,"allowFileAccess":true},"logging":{"level":"DEBUG","redactSensitiveData":false}}'),

        ('login-enterprise-sso.json', 'login', '{"provider":"oidc","issuer":"https://sso.company.example.com","clientId":"cloud-native-platform","redirectUri":"https://platform.example.com/auth/callback","session":{"timeoutMinutes":60,"renewalMinutes":15,"cookieSecure":true},"mfa":{"required":true,"methods":["totp","webauthn"]},"passwordPolicy":{"minLength":12,"rotationDays":90}}'),
        ('login-factory-local-sso.json', 'login', '{"provider":"saml","issuer":"https://factory-idp.example.com/metadata","clientId":"factory-config-portal","redirectUri":"https://factory-config.example.com/auth/callback","session":{"timeoutMinutes":45,"renewalMinutes":10,"cookieSecure":true},"mfa":{"required":true,"methods":["totp"]},"passwordPolicy":{"minLength":10,"rotationDays":120}}'),
        ('login-development-basic.json', 'login', '{"provider":"local","issuer":"dev-auth","clientId":"cloud-native-dev","redirectUri":"http://localhost:5173/auth/callback","session":{"timeoutMinutes":240,"renewalMinutes":30,"cookieSecure":false},"mfa":{"required":false,"methods":[]},"passwordPolicy":{"minLength":8,"rotationDays":0}}')
) AS seed(name, type_code, raw_content)
JOIN template_types tt ON tt.code = seed.type_code
WHERE NOT EXISTS (
    SELECT 1
    FROM configurations existing
    WHERE existing.kind = 'template'
      AND existing.template_type_id = tt.id
)
AND NOT EXISTS (
    SELECT 1
    FROM configurations existing_name
    WHERE existing_name.kind = 'template'
      AND existing_name.name = seed.name
);
