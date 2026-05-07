const FACTORIES = Array.from({ length: 12 }, (_, index) => `Factory ${String.fromCharCode(65 + index)}`);
const ENVIRONMENTS = ['Development', 'Testing', 'Staging', 'Production'];

const ENV_PROFILES = {
  Development: {
    suffix: 'dev',
    port: 8081,
    logLevel: 'DEBUG',
    replicas: 1,
    dbHost: 'ai-db.dev.internal',
    cacheTtl: 300,
    secureCookie: false,
  },
  Testing: {
    suffix: 'testing',
    port: 8082,
    logLevel: 'DEBUG',
    replicas: 1,
    dbHost: 'ai-db.testing.internal',
    cacheTtl: 420,
    secureCookie: true,
  },
  Staging: {
    suffix: 'staging',
    port: 8080,
    logLevel: 'INFO',
    replicas: 2,
    dbHost: 'ai-db.staging.internal',
    cacheTtl: 600,
    secureCookie: true,
  },
  Production: {
    suffix: 'prod',
    port: 8080,
    logLevel: 'ERROR',
    replicas: 4,
    dbHost: 'ai-db.prod.internal',
    cacheTtl: 900,
    secureCookie: true,
  },
};

function leafPaths(value, prefix = '') {
  if (Array.isArray(value)) {
    return value.flatMap((item, index) => leafPaths(item, `${prefix}[${index}]`));
  }

  if (value && typeof value === 'object') {
    return Object.entries(value).flatMap(([key, child]) => (
      leafPaths(child, prefix ? `${prefix}.${key}` : key)
    ));
  }

  return prefix ? [prefix] : [];
}

function valueAtPath(root, path) {
  const segments = path.replaceAll('[', '.[').split('.').filter(Boolean);
  let current = root;

  for (const segment of segments) {
    if (segment.startsWith('[')) {
      current = Array.isArray(current) ? current[Number(segment.slice(1, -1))] : undefined;
    } else {
      current = current?.[segment];
    }

    if (current === undefined || current === null) return '-';
  }

  return typeof current === 'object' ? JSON.stringify(current) : String(current);
}

function section(templateType, templateName, parsedContent, priority) {
  const keyPaths = leafPaths(parsedContent);

  return {
    templateId: `${templateName}-${priority}`,
    templateName,
    templateType: {
      id: templateType.toLowerCase().replaceAll(/[^a-z0-9]+/g, '-'),
      code: templateType.toLowerCase().replaceAll(/[^a-z0-9]+/g, '_'),
      name: templateType,
    },
    format: 'json',
    status: 'active',
    rawContent: JSON.stringify(parsedContent, null, 2),
    parsedContent,
    keyPaths,
    keys: keyPaths.map((key) => ({ key, defaultValue: valueAtPath(parsedContent, key) })),
    priority,
  };
}

function buildSections(envName, factoryName) {
  const profile = ENV_PROFILES[envName];
  const factoryCode = factoryName.toLowerCase().replace(' ', '-');

  return [
    section(
      'Application Config',
      `application-config-ai-${profile.suffix}.json`,
      {
        serviceName: 'ai-agent',
        port: profile.port,
        logLevel: profile.logLevel,
        timezone: 'Asia/Taipei',
        contextPath: '/api/agent',
        requestTimeoutMs: envName === 'Production' ? 3000 : 6000,
        maxPageSize: envName === 'Production' ? 200 : 80,
        factoryCode,
      },
      100,
    ),
    section(
      'Database Config',
      `database-config-ai-${profile.suffix}.json`,
      {
        host: profile.dbHost,
        port: 5432,
        databaseName: envName === 'Production' ? 'ai_agent' : `ai_agent_${profile.suffix}`,
        username: 'ai_agent',
        sslEnabled: envName === 'Production' || envName === 'Staging',
        connectionTimeoutMs: envName === 'Production' ? 10000 : 30000,
        pool: {
          minIdle: envName === 'Production' ? 10 : 2,
          maxSize: envName === 'Production' ? 50 : 12,
        },
      },
      110,
    ),
    section(
      'Cache Config',
      `cache-config-ai-${profile.suffix}.json`,
      {
        provider: 'redis',
        host: `redis.${profile.suffix}.internal`,
        port: 6379,
        ttlSeconds: profile.cacheTtl,
        keyPrefix: `ai:${factoryCode}:${profile.suffix}`,
        clusterEnabled: envName === 'Production',
        maxEntries: envName === 'Production' ? 200000 : 25000,
        evictionPolicy: envName === 'Production' ? 'volatile-ttl' : 'allkeys-lru',
      },
      120,
    ),
    section(
      'External Service Config',
      `external-service-config-ai-${profile.suffix}.json`,
      {
        paymentService: { baseUrl: `https://model.${profile.suffix}.internal` },
        inventoryService: { baseUrl: `https://vector.${profile.suffix}.internal` },
        timeoutMs: envName === 'Production' ? 4000 : 8000,
        authHeaderName: 'X-Service-Token',
        retry: {
          maxAttempts: envName === 'Production' ? 4 : 2,
          backoffMs: envName === 'Production' ? 500 : 200,
        },
        circuitBreaker: {
          enabled: envName !== 'Development',
          failureThreshold: envName === 'Production' ? 5 : 10,
        },
      },
      130,
    ),
    section(
      'Security / Auth Config',
      `security-auth-config-ai-${profile.suffix}.json`,
      {
        jwt: {
          issuer: `ai-agent-${profile.suffix}`,
          expirationMinutes: envName === 'Production' ? 60 : 120,
        },
        oauth: { clientId: `ai-agent-${profile.suffix}-client` },
        password: {
          minLength: envName === 'Production' ? 12 : 8,
          requireMfa: envName === 'Production' || envName === 'Staging',
        },
        cors: { allowedOrigins: [`https://${profile.suffix}.agent.example.com`] },
        session: { cookieSecure: profile.secureCookie },
        rateLimit: { perMinute: envName === 'Production' ? 120 : 300 },
      },
      140,
    ),
    section(
      'Deployment Config',
      `deployment-config-ai-${profile.suffix}.json`,
      {
        image: {
          repository: 'registry.local/ai-agent',
          tag: profile.suffix,
        },
        replicas: profile.replicas,
        resources: {
          cpu: envName === 'Production' ? '2000m' : '750m',
          memory: envName === 'Production' ? '4Gi' : '1Gi',
        },
        healthCheck: { path: '/actuator/health' },
        nodeSelector: { workload: envName === 'Production' ? 'critical' : 'general' },
        rollingUpdate: { maxUnavailable: envName === 'Production' ? 0 : 1 },
      },
      150,
    ),
  ];
}

function buildAiAgentScopes() {
  return FACTORIES.flatMap((factoryName) => (
    ENVIRONMENTS.map((environmentName) => ({
      id: `ai-agent-${factoryName.toLowerCase().replace(' ', '-')}-${environmentName.toLowerCase()}`,
      siteCode: factoryName.toLowerCase().replace(' ', '-'),
      siteName: factoryName,
      environmentCode: environmentName.toLowerCase(),
      environmentName,
      templateCount: 6,
      sections: buildSections(environmentName, factoryName),
    }))
  ));
}

export const projectRows = [
  {
    id: 'ai-agent',
    code: 'ai-agent',
    projectCode: 'ai-agent',
    projectName: 'AI Agent',
    name: 'AI Agent',
    owner: 'Platform Config Team',
    sites: FACTORIES,
    environments: ENVIRONMENTS,
    templates: [
      'Application Config',
      'Database Config',
      'Cache Config',
      'External Service Config',
      'Security / Auth Config',
      'Deployment Config',
    ],
    templateSelections: [],
    missingTemplateTypes: [],
    overrides: [],
    scopes: buildAiAgentScopes(),
    summary: '12 factories / 4 environments / 6 template types per scope',
  },
  {
    name: 'Core API',
    owner: 'Backend Platform',
    sites: ['Global', 'US-West-12', 'EU-Central-2'],
    environments: ['Development', 'Staging', 'Production'],
    templates: ['DB Base Module', 'Observability Standard', 'Secret Bundle'],
    overrides: ['DB_TIMEOUT', 'DB_HOST', 'API_GATEWAY_KEY'],
    scopes: [],
    summary: '142 effective keys / 8 active overrides / 3 pending approvals',
  },
  {
    name: 'Admin UI',
    owner: 'Release Engineering',
    sites: ['Global', 'US-West-1'],
    environments: ['Staging', 'Production'],
    templates: ['Release Controls', 'Observability Standard'],
    overrides: ['FEATURE_FLAG_X', 'LOG_LEVEL'],
    scopes: [],
    summary: '87 effective keys / 2 active overrides / 1 pending approval',
  },
];
