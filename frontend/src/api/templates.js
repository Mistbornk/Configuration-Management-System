const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8080';

export async function fetchTemplates() {
  const response = await fetch(`${API_BASE_URL}/api/templates`, {
    headers: {
      Accept: 'application/json',
    },
  });

  if (!response.ok) {
    throw new Error(`Request failed: ${response.status} ${response.statusText}`);
  }

  const templates = await response.json();
  return templates.map(normalizeTemplate);
}

export async function createTemplate({ name, format, rawContent, createdBy = null }) {
  const response = await fetch(`${API_BASE_URL}/api/templates`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ name, format, rawContent, createdBy }),
  });

  if (!response.ok) {
    throw new Error(`Request failed: ${response.status} ${response.statusText}`);
  }

  return normalizeTemplate(await response.json());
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
