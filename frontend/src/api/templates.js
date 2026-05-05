import { httpRequest } from '../lib/httpClient.js';

export async function fetchTemplates(token) {
  const templates = await httpRequest('/api/templates', {
    method: 'GET',
    token,
    headers: {
      Accept: 'application/json',
    },
  });
  return templates.map(normalizeTemplate);
}

export async function createTemplate({ name, format, rawContent, createdBy = null }, token) {
  const createdTemplate = await httpRequest('/api/templates', {
    method: 'POST',
    token,
    headers: {
      Accept: 'application/json',
    },
    body: { name, format, rawContent, createdBy },
  });
  return normalizeTemplate(createdTemplate);
}

export function normalizeTemplate(template) {
  const keys = flattenTemplateKeys(template.parsedContent);

  return {
    ...template,
    description: `${formatLabel(template.format)} template fragment`,
    keys,
    keysCount: keys.length,
    usedBy: 0,
    overridable: keys.length,
    projects: [],
  };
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
