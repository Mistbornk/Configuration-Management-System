import { fetchCatalog } from './catalog.js';
import { httpRequest } from '../lib/httpClient.js';

export function parseTemplateContent(rawContent, format, token) {
  return httpRequest('/api/templates/parse', { method: 'POST', token, body: { rawContent, format } });
}

export async function fetchTemplates(token) {
  const templates = await fetchCatalog('templates', token);
  return templates.map(normalizeTemplate);
}

export async function createTemplate({ name, format, rawContent, templateTypeId, createdBy = null }, token) {
  const createdTemplate = await httpRequest('/api/templates', {
    method: 'POST',
    token,
    headers: {
      Accept: 'application/json',
    },
    body: { name, format, rawContent, templateTypeId, createdBy },
  });
  return normalizeTemplate(createdTemplate);
}

export async function fetchTemplateImpact(id, token) {
  return httpRequest(`/api/templates/${id}/impact`, {
    method: 'GET',
    token,
    headers: {
      Accept: 'application/json',
    },
  });
}

export function normalizeTemplate(template) {
  const keys = Array.isArray(template.keyPaths)
    ? template.keyPaths.map((key) => ({ key, defaultValue: lookupValue(template.parsedContent, key), overridable: true }))
    : flattenTemplateKeys(template.parsedContent);

  return {
    ...template,
    description: `${formatLabel(template.format)} ${template.templateType?.name ?? 'template'} value variant`,
    keys,
    keysCount: keys.length,
    usedBy: 0,
    overridable: keys.length,
    projects: [],
  };
}

export async function fetchTemplateTypes(token) {
  return httpRequest('/api/template-types', {
    method: 'GET',
    token,
    headers: {
      Accept: 'application/json',
    },
  });
}

export async function createTemplateType({ code, name, description }, token) {
  return httpRequest('/api/template-types', {
    method: 'POST',
    token,
    headers: {
      Accept: 'application/json',
    },
    body: { code, name, description },
  });
}

export async function updateTemplateType(id, { name, description }, token) {
  return httpRequest(`/api/template-types/${id}`, {
    method: 'PUT',
    token,
    headers: {
      Accept: 'application/json',
    },
    body: { name, description },
  });
}

export async function deleteTemplateType(id, token) {
  return httpRequest(`/api/template-types/${id}`, {
    method: 'DELETE',
    token,
  });
}

function formatLabel(format) {
  return String(format ?? '').toUpperCase();
}

function flattenTemplateKeys(value, path = []) {
  if (value == null) return [];

  if (Array.isArray(value)) {
    return value.flatMap((item, index) => flattenTemplateKeys(item, [...path, `[${index}]`]));
  }

  if (typeof value === 'object') {
    return Object.entries(value).flatMap(([key, child]) => flattenTemplateKeys(child, [...path, key]));
  }

  return [
    {
      key: path.join('.').replaceAll('.[', '['),
      defaultValue: String(value),
      overridable: true,
    },
  ];
}

function lookupValue(root, path) {
  if (!root || !path) return '—';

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
      return '—';
    }
  }

  if (typeof current === 'object') {
    return JSON.stringify(current);
  }
  return String(current);
}
