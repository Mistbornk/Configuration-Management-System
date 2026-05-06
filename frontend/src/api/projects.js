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

export function normalizeProject(project) {
  const templates = project.templates ?? [];
  const templateNames = templates.map((selection) => selection.templateName);
  const inheritedKeyCount = templates.reduce((sum, selection) => sum + (selection.keysCount ?? 0), 0);

  return {
    ...project,
    id: project.id,
    name: project.projectName,
    code: project.projectCode,
    owner: 'Backend API',
    sites: ['Global'],
    environments: ['Production'],
    templates: templateNames,
    templateSelections: templates,
    missingTemplateTypes: project.missingTemplateTypes ?? [],
    overrides: [],
    summary: `${inheritedKeyCount} selected template keys / ${templates.length} template variant${templates.length === 1 ? '' : 's'}`,
  };
}
