export function buildInitialTemplateShape(templateTypeId, templates) {
  const baseline = findBaselineTemplate(templateTypeId, templates);
  return baseline?.parsedContent
    ? blankTemplateShape(baseline.parsedContent)
    : { value: '' };
}

export function findBaselineTemplate(templateTypeId, templates) {
  if (!templateTypeId) return null;

  const sameType = templates.filter((template) => template.templateType?.id === templateTypeId);
  return sameType.find((template) => template.status === 'active') ?? sameType[0] ?? null;
}

export function detectTemplateFileFormat(fileName) {
  const ext = String(fileName).toLowerCase().split('.').pop();
  if (ext === 'json') return 'json';
  return 'yaml';
}

export function leafPathsFromValue(value) {
  return flattenShapeFields(value)
    .map((field) => field.path)
    .sort();
}

export function compareKeySets(baselineKeys, importedKeys) {
  if (baselineKeys.length === 0) {
    return { consistent: importedKeys.length > 0, missing: [], extra: [] };
  }

  const baseline = new Set(baselineKeys);
  const imported = new Set(importedKeys);
  const missing = baselineKeys.filter((key) => !imported.has(key));
  const extra = importedKeys.filter((key) => !baseline.has(key));

  return {
    consistent: missing.length === 0 && extra.length === 0,
    missing,
    extra,
  };
}

export function blankTemplateShape(value) {
  if (Array.isArray(value)) {
    return value.map(blankTemplateShape);
  }

  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, child]) => [key, blankTemplateShape(child)]),
    );
  }

  return '';
}

export function flattenShapeFields(value, path = []) {
  if (Array.isArray(value)) {
    if (value.length === 0) {
      return [{ path: formatShapePath(path), value: '' }];
    }
    return value.flatMap((item, index) => flattenShapeFields(item, [...path, `[${index}]`]));
  }

  if (value && typeof value === 'object') {
    const entries = Object.entries(value);
    if (entries.length === 0) {
      return [{ path: formatShapePath(path), value: '' }];
    }
    return entries.flatMap(([key, child]) => flattenShapeFields(child, [...path, key]));
  }

  return [{ path: formatShapePath(path), value: value == null ? '' : String(value) }];
}

export function setShapeValue(shape, path, value) {
  const segments = parseShapePath(path);
  return setShapeValueAtPath(shape, segments, value);
}

export function setShapeValueAtPath(current, segments, value) {
  if (segments.length === 0) {
    return value;
  }

  const [head, ...rest] = segments;
  if (typeof head === 'number') {
    const nextArray = Array.isArray(current) ? [...current] : [];
    nextArray[head] = setShapeValueAtPath(nextArray[head], rest, value);
    return nextArray;
  }

  return {
    ...(current && typeof current === 'object' && !Array.isArray(current) ? current : {}),
    [head]: setShapeValueAtPath(current?.[head], rest, value),
  };
}

export function formatShapePath(path) {
  if (path.length === 0) return 'value';
  return path.join('.').replaceAll('.[', '[');
}

export function parseShapePath(path) {
  if (path === 'value') return [];

  return path
    .replaceAll('[', '.[')
    .split('.')
    .filter(Boolean)
    .map((segment) => (
      segment.startsWith('[')
        ? Number(segment.slice(1, -1))
        : segment
    ));
}

export function serializeTemplateShape(shape, format) {
  if (String(format).toLowerCase() === 'json') {
    return JSON.stringify(shape, null, 2);
  }

  return toYaml(shape);
}

export function toYaml(value, indent = 0) {
  const space = ' '.repeat(indent);

  if (Array.isArray(value)) {
    if (value.length === 0) return `${space}[]`;

    return value.map((item) => {
      if (item && typeof item === 'object') {
        return `${space}-\n${toYaml(item, indent + 2)}`;
      }
      return `${space}- ${yamlScalar(item)}`;
    }).join('\n');
  }

  if (value && typeof value === 'object') {
    const entries = Object.entries(value);
    if (entries.length === 0) return `${space}{}`;

    return entries.map(([key, child]) => {
      if (child && typeof child === 'object') {
        return `${space}${key}:\n${toYaml(child, indent + 2)}`;
      }
      return `${space}${key}: ${yamlScalar(child)}`;
    }).join('\n');
  }

  return `${space}${yamlScalar(value)}`;
}

export function yamlScalar(value) {
  if (value === '') return '""';
  if (value === null) return 'null';
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return JSON.stringify(String(value));
}
