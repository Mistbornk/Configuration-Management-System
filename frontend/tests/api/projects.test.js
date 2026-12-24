import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../src/lib/httpClient.js', () => ({
  httpRequest: vi.fn(),
}));

import { httpRequest } from '../../src/lib/httpClient.js';
import {
  addProjectScope,
  cloneProject,
  createProject,
  deleteProject,
  fetchProjectScopeConfig,
  fetchProjects,
  normalizeProject,
  removeProjectScope,
  updateProject,
  updateProjectTemplates,
} from '../../src/api/projects.js';

const projectResponse = {
  id: 'project-1',
  projectCode: 'core-api',
  projectName: 'Core API',
  scopes: [
    { id: 'scope-1', siteName: 'Factory A', environmentName: 'Production', templateCount: 2 },
    { id: 'scope-2', siteCode: 'dev-site', environmentCode: 'Development' },
  ],
  templates: [
    { templateId: 'tpl-1', templateName: 'db-prod.yaml', keysCount: 3 },
    { templateId: 'tpl-2', templateName: 'login-prod.yaml', keysCount: 2 },
  ],
};

describe('projects api', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('fetchProjects forwards token and normalizes project summaries', async () => {
    httpRequest.mockResolvedValue({ items: [projectResponse], nextPage: null });

    const projects = await fetchProjects('token-1');

    expect(httpRequest).toHaveBeenCalledWith('/api/catalog/projects?page=0&size=50&q=', {
      method: 'GET',
      token: 'token-1',
      headers: { Accept: 'application/json' },
    });
    expect(projects[0]).toMatchObject({
      id: 'project-1',
      name: 'Core API',
      code: 'core-api',
      sites: ['Factory A', 'dev-site'],
      environments: ['Development', 'Production'],
      templates: ['db-prod.yaml', 'login-prod.yaml'],
      summary: '2 scopes / 5 selected template keys / 2 template variants',
    });
  });

  it('create/update/clone scope operations call expected endpoints', async () => {
    httpRequest.mockResolvedValue(projectResponse);

    await createProject({ projectCode: 'new-api', projectName: 'New API', templateSelections: ['tpl-1'] }, 'token-2');
    await updateProject('project-1', { projectCode: 'core-api', projectName: 'Core Platform' }, 'token-3');
    await updateProjectTemplates('project-1', ['tpl-2'], 'token-4');
    await cloneProject('project-1', {
      projectCode: 'core-api-copy',
      projectName: 'Core API Copy',
      sourceScopeId: 'scope-1',
      templateSelections: ['tpl-1'],
    }, 'token-5');
    await addProjectScope('project-1', { siteId: 'site-1', environmentId: 'env-1' }, 'token-6');
    await removeProjectScope('project-1', 'scope-1', 'token-7');

    expect(httpRequest).toHaveBeenNthCalledWith(1, '/api/projects', expect.objectContaining({ method: 'POST', token: 'token-2' }));
    expect(httpRequest).toHaveBeenNthCalledWith(2, '/api/projects/project-1', expect.objectContaining({ method: 'PATCH', token: 'token-3' }));
    expect(httpRequest).toHaveBeenNthCalledWith(3, '/api/projects/project-1/templates', expect.objectContaining({ method: 'PUT', token: 'token-4' }));
    expect(httpRequest).toHaveBeenNthCalledWith(4, '/api/projects/project-1/clone', expect.objectContaining({ method: 'POST', token: 'token-5' }));
    expect(httpRequest).toHaveBeenNthCalledWith(5, '/api/projects/project-1/scopes', expect.objectContaining({ method: 'POST', token: 'token-6' }));
    expect(httpRequest).toHaveBeenNthCalledWith(6, '/api/projects/project-1/scopes/scope-1', expect.objectContaining({ method: 'DELETE', token: 'token-7' }));
  });

  it('deleteProject calls the delete endpoint without expecting a response body', async () => {
    httpRequest.mockResolvedValue(undefined);

    await deleteProject('project-1', 'token-8');

    expect(httpRequest).toHaveBeenCalledWith('/api/projects/project-1', {
      method: 'DELETE',
      token: 'token-8',
    });
  });

  it('fetchProjectScopeConfig normalizes nested key paths and missing values', async () => {
    httpRequest.mockResolvedValue({
      scope: { id: 'scope-1', siteCode: 'global', environmentCode: 'default' },
      sections: [
        {
          templateName: 'db-prod.yaml',
          keyPaths: ['db.timeout', 'db.ports[0]', 'db.missing'],
          parsedContent: { db: { timeout: '30s', ports: [5432] } },
        },
      ],
    });

    const config = await fetchProjectScopeConfig('project-1', 'scope-1', 'token-9');

    expect(httpRequest).toHaveBeenCalledWith('/api/projects/project-1/scopes/scope-1/config', {
      method: 'GET',
      token: 'token-9',
      headers: { Accept: 'application/json' },
    });
    expect(config.scope.siteName).toBe('global');
    expect(config.sections[0].keys).toEqual([
      {
        key: 'db.timeout',
        baseValue: '30s',
        defaultValue: '30s',
        effectiveValue: '30s',
        overrideValue: null,
        overridden: false,
      },
      {
        key: 'db.ports[0]',
        baseValue: '5432',
        defaultValue: '5432',
        effectiveValue: '5432',
        overrideValue: null,
        overridden: false,
      },
      {
        key: 'db.missing',
        baseValue: '-',
        defaultValue: '-',
        effectiveValue: '-',
        overrideValue: null,
        overridden: false,
      },
    ]);
    expect(config.sections[0].keysCount).toBe(3);
  });

  it('fetchProjectScopeConfig uses approved overrides as effective key values', async () => {
    httpRequest.mockResolvedValue({
      scope: { id: 'scope-1', siteCode: 'global', environmentCode: 'default' },
      sections: [
        {
          templateName: 'db-prod.yaml',
          keyPaths: ['db.timeout', 'db.pool'],
          parsedContent: { db: { timeout: '30s', pool: { max: 5 } } },
          overrides: [
            { configKey: 'db.timeout', value: '45s', isDeleted: false },
            { configKey: 'db.pool', value: { max: 10 }, isDeleted: false },
          ],
        },
      ],
    });

    const config = await fetchProjectScopeConfig('project-1', 'scope-1', 'token-10');

    expect(config.sections[0].keys).toEqual([
      {
        key: 'db.timeout',
        baseValue: '30s',
        defaultValue: '45s',
        effectiveValue: '45s',
        overrideValue: '45s',
        overridden: true,
      },
      {
        key: 'db.pool',
        baseValue: '{"max":5}',
        defaultValue: '{"max":10}',
        effectiveValue: '{"max":10}',
        overrideValue: '{"max":10}',
        overridden: true,
      },
    ]);
  });

  it('normalizeProject handles empty scopes and singular summary text', () => {
    const normalized = normalizeProject({
      id: 'project-2',
      projectCode: 'single',
      projectName: 'Single Scope',
      scopes: [{ siteName: 'Factory B', environmentName: 'Testing' }],
      templates: [{ templateName: 'cache.yaml', keysCount: 1 }],
    });

    expect(normalized.summary).toBe('1 scope / 1 selected template keys / 1 template variant');
    expect(normalized.environments).toEqual(['Testing']);
  });
});
