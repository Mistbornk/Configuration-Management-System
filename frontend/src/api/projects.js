import { httpRequest } from '../lib/httpClient.js';

export async function fetchProjects(token) {
  const projects = await httpRequest('/api/projects', {
    method: 'GET',
    token,
    headers: {
      Accept: 'application/json',
    },
  });

  return projects.map(normalizeProject);
}

export async function createProject({ projectCode, projectName, templateSelections }, token) {
  const project = await httpRequest('/api/projects', {
    method: 'POST',
    token,
    headers: {
      Accept: 'application/json',
    },
    body: { projectCode, projectName, templateSelections },
  });

  return normalizeProject(project);
}

export async function updateProjectTemplates(projectId, templateSelections, token) {
  const project = await httpRequest(`/api/projects/${projectId}/templates`, {
    method: 'PUT',
    token,
    headers: {
      Accept: 'application/json',
    },
    body: { templateSelections },
  });

  return normalizeProject(project);
}

export async function updateProject(projectId, { projectCode, projectName }, token) {
  const project = await httpRequest(`/api/projects/${projectId}`, {
    method: 'PATCH',
    token,
    headers: {
      Accept: 'application/json',
    },
    body: { projectCode, projectName },
  });

  return normalizeProject(project);
}

export async function cloneProject(sourceProjectId, { projectCode, projectName, sourceScopeId, templateSelections }, token) {
  const project = await httpRequest(`/api/projects/${sourceProjectId}/clone`, {
    method: 'POST',
    token,
    headers: {
      Accept: 'application/json',
    },
    body: { projectCode, projectName, sourceScopeId, templateSelections },
  });

  return normalizeProject(project);
}

export async function deleteProject(projectId, token) {
  await httpRequest(`/api/projects/${projectId}`, {
    method: 'DELETE',
    token,
  });
}

export async function addProjectScope(projectId, { siteId, environmentId }, token) {
  const project = await httpRequest(`/api/projects/${projectId}/scopes`, {
    method: 'POST',
    token,
    headers: {
      Accept: 'application/json',
    },
    body: { siteId, environmentId },
  });

  return normalizeProject(project);
}

export async function removeProjectScope(projectId, scopeId, token) {
  const project = await httpRequest(`/api/projects/${projectId}/scopes/${scopeId}`, {
    method: 'DELETE',
    token,
    headers: {
      Accept: 'application/json',
    },
  });

  return normalizeProject(project);
}

export async function fetchProjectScopeConfig(projectId, scopeId, token) {
  const config = await httpRequest(`/api/projects/${projectId}/scopes/${scopeId}/config`, {
    method: 'GET',
    token,
    headers: {
      Accept: 'application/json',
    },
  });

  return normalizeProjectScopeConfig(config);
}

export function normalizeProject(project) {
  const templates = project.templates ?? [];
  const templateNames = templates.map((selection) => selection.templateName);
  const inheritedKeyCount = templates.reduce((sum, selection) => sum + (selection.keysCount ?? 0), 0);
  const scopes = (project.scopes ?? []).map(normalizeProjectScope);

  return {
    ...project,
    id: project.id,
    name: project.projectName,
    code: project.projectCode,
    owner: 'Backend API',
    sites: uniqueValues(scopes.map((scope) => scope.siteName)),
    environments: sortEnvironments(uniqueValues(scopes.map((scope) => scope.environmentName))),
    templates: templateNames,
    templateSelections: templates,
    missingTemplateTypes: project.missingTemplateTypes ?? [],
    overrides: [],
    scopes,
    summary: `${scopes.length} scope${scopes.length === 1 ? '' : 's'} / ${inheritedKeyCount} selected template keys / ${templates.length} template variant${templates.length === 1 ? '' : 's'}`,
  };
}

export function normalizeProjectScope(scope) {
  return {
    ...scope,
    siteName: scope.siteName ?? scope.siteCode ?? 'Global',
    environmentName: scope.environmentName ?? scope.environmentCode ?? 'Default',
    templateCount: scope.templateCount ?? 0,
  };
}

export function normalizeProjectScopeConfig(config) {
  return {
    ...config,
    scope: normalizeProjectScope(config.scope ?? {}),
    sections: (config.sections ?? []).map((section) => ({
      ...section,
      keys: buildSectionKeys(section),
      keysCount: section.keyPaths?.length ?? 0,
    })),
  };
}

function buildSectionKeys(section) {
  const activeOverrides = new Map(
    (section.overrides ?? [])
      .filter((override) => !override.isDeleted)
      .filter((override) => !override.templateId || override.templateId === section.templateId)
      .map((override) => [override.configKey, override.value]),
  );

  return (section.keyPaths ?? []).map((key) => {
    const hasOverride = activeOverrides.has(key);
    const baseValue = lookupValue(section.parsedContent, key);
    const effectiveValue = hasOverride ? formatConfigValue(activeOverrides.get(key)) : baseValue;
    return {
      key,
      baseValue,
      defaultValue: effectiveValue,
      effectiveValue,
      overrideValue: hasOverride ? effectiveValue : null,
      overridden: hasOverride,
    };
  });
}

function uniqueValues(values) {
  return Array.from(new Set(values.filter(Boolean)));
}

function sortEnvironments(values) {
  const order = new Map([
    ['Development', 0],
    ['Testing', 1],
    ['Staging', 2],
    ['Production', 3],
  ]);

  return [...values].sort((left, right) => (
    (order.get(left) ?? 99) - (order.get(right) ?? 99) || left.localeCompare(right)
  ));
}

function lookupValue(root, path) {
  if (!root || !path) return '-';

  const segments = path.replaceAll('[', '.[').split('.').filter(Boolean);
  let current = root;
  for (const segment of segments) {
    if (segment.startsWith('[')) {
      const index = Number(segment.slice(1, -1));
      current = Array.isArray(current) ? current[index] : undefined;
    } else {
      current = current?.[segment];
    }

    if (current === undefined || current === null) {
      return '-';
    }
  }

  if (typeof current === 'object') {
    return JSON.stringify(current);
  }
  return String(current);
}

function formatConfigValue(value) {
  if (value === undefined || value === null) return '-';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}
