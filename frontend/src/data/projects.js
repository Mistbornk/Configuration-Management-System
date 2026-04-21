export const projectRows = [
  {
    name: 'Core API',
    owner: 'Backend Platform',
    sites: ['Global', 'US-West-12', 'EU-Central-2'],
    environments: ['Development', 'Staging', 'Production'],
    templates: ['DB Base Module', 'Observability Standard', 'Secret Bundle'],
    overrides: ['DB_TIMEOUT', 'DB_HOST', 'API_GATEWAY_KEY'],
    summary: '142 effective keys / 8 active overrides / 3 pending approvals',
  },
  {
    name: 'Admin UI',
    owner: 'Release Engineering',
    sites: ['Global', 'US-West-1'],
    environments: ['Staging', 'Production'],
    templates: ['Release Controls', 'Observability Standard'],
    overrides: ['FEATURE_FLAG_X', 'LOG_LEVEL'],
    summary: '87 effective keys / 2 active overrides / 1 pending approval',
  },
  {
    name: 'Inventory API',
    owner: 'Supply Systems',
    sites: ['APAC-1', 'US-East-2'],
    environments: ['Staging', 'Production'],
    templates: ['DB Base Module', 'Observability Standard'],
    overrides: ['DB_POOL_SIZE'],
    summary: '96 effective keys / 1 active override / 0 pending approvals',
  },
];
