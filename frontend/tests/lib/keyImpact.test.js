import { describe, expect, it } from 'vitest';
import { analyzeKey } from '../../src/lib/keyImpact.js';

describe('analyzeKey', () => {
  it('calculates sources, inherited projects, and overrides', () => {
    const templates = [
      {
        id: 'tpl-db',
        name: 'db-base.yaml',
        keys: [{ key: 'db.timeout', defaultValue: '30s' }],
      },
    ];
    const projects = [
      {
        name: 'Core API',
        templates: ['db-base.yaml'],
        overrides: [],
        scopes: [{ siteName: 'US', environmentName: 'Prod', sections: [{ templateId: 'tpl-db', overrides: [{ configKey: 'db.timeout', value: '30s', isDeleted: false }] }] }],
        sites: ['US'],
        environments: ['Prod'],
      },
      {
        name: 'Admin UI',
        templates: ['db-base.yaml'],
        overrides: [],
        sites: ['EU'],
        environments: ['Staging'],
      },
    ];

    const impact = analyzeKey('db.timeout', templates, projects);

    expect(impact.totals.sources).toBe(1);
    expect(impact.totals.inheritedProjects).toBe(2);
    expect(impact.totals.overrideScopes).toBe(1);
    expect(impact.overrides[0].project).toBe('Core API');
    expect(impact.overrides[0].defaultValue).toBe('30s');
  });
});
