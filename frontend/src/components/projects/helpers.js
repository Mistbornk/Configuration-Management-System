import { getConfigValue, replaceConfigValue } from '../../lib/configPath.js';

// The API returns this instead of a secret the user may not see.
export const SECRET_MASK = '********************';
export const DEFAULT_ENVIRONMENTS = ['Development', 'Staging', 'Production'];

export function parseOverrideValue(value) {
  const text = String(value ?? '').trim();
  if (!text) return '';
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

export function applyEffectiveValues(parsedContent, keys) {
  const root = cloneJsonValue(parsedContent);
  keys
    .filter((item) => item.overridden)
    .forEach((item) => {
      setValueAtPath(
        root,
        item.key,
        item.rawOverrideValue ?? parseDisplayValue(item.effectiveValue ?? item.defaultValue),
      );
    });
  return root;
}

export function cloneJsonValue(value) {
  if (value === undefined || value === null) return {};
  return JSON.parse(JSON.stringify(value));
}

export function parseDisplayValue(value) {
  if (typeof value !== 'string') return value;
  const text = value.trim();
  if (!text) return '';
  try {
    return JSON.parse(text);
  } catch {
    return value;
  }
}

export function setValueAtPath(root, path, value) {
  if (replaceConfigValue(root, path, value)) return;

  const segments = parseConfigPath(path);
  if (!segments.length) return;

  let current = root;
  segments.slice(0, -1).forEach((segment, index) => {
    const nextSegment = segments[index + 1];
    if (typeof segment === 'number') {
      if (!Array.isArray(current)) return;
      current[segment] ??= typeof nextSegment === 'number' ? [] : {};
      current = current[segment];
      return;
    }

    current[segment] ??= typeof nextSegment === 'number' ? [] : {};
    current = current[segment];
  });

  const last = segments.at(-1);
  current[last] = value;
}

export function parseConfigPath(path) {
  return String(path ?? '')
    .replaceAll('[', '.[')
    .split('.')
    .filter(Boolean)
    .map((segment) => (
      segment.startsWith('[') ? Number(segment.slice(1, -1)) : segment
    ));
}

export function normalizeProjectTemplateForModal(section, templates = []) {
  const templateId = section.templateId ?? section.id;
  const sourceTemplate = templates.find((template) => template.id === templateId) ?? {};
  const rawKeys = section.keys ?? sourceTemplate.keys ?? (section.keyPaths ?? sourceTemplate.keyPaths ?? []).map((key) => ({
    key,
    defaultValue: getValueAtPath(section.parsedContent ?? sourceTemplate.parsedContent, key),
  }));
  const keys = rawKeys.map((item) => ({
    key: item.key,
    defaultValue: item.effectiveValue ?? item.defaultValue ?? item.baseValue ?? '-',
    effectiveValue: item.effectiveValue ?? item.defaultValue ?? item.baseValue ?? '-',
    baseValue: item.baseValue ?? getValueAtPath(section.parsedContent ?? sourceTemplate.parsedContent, item.key),
    overrideValue: item.overrideValue ?? null,
    rawOverrideValue: item.rawOverrideValue,
    overridden: Boolean(item.overridden),
    overridable: item.overridable ?? true,
  }));

  return {
    ...sourceTemplate,
    ...section,
    id: templateId,
    name: section.templateName ?? sourceTemplate.name ?? 'Selected template',
    templateName: section.templateName ?? sourceTemplate.name,
    format: section.format ?? sourceTemplate.format,
    status: section.status ?? sourceTemplate.status ?? 'active',
    // Must belong to the content above: edits send it as the version they are based on.
    version: section.version ?? (section.rawContent === undefined ? sourceTemplate.version : undefined),
    updatedAt: section.updatedAt ?? sourceTemplate.updatedAt,
    rawContent: section.rawContent ?? sourceTemplate.rawContent ?? '',
    parsedContent: section.parsedContent ?? sourceTemplate.parsedContent ?? {},
    keyPaths: section.keyPaths ?? sourceTemplate.keyPaths ?? keys.map((item) => item.key),
    keys,
    keysCount: keys.length,
    templateType: section.templateType ?? sourceTemplate.templateType,
    description: sourceTemplate.description ?? [
      section.cloneSource ? `Source scope: ${section.cloneSource.siteName} / ${section.cloneSource.environmentName}` : null,
      section.priority === undefined ? null : `Priority ${section.priority}`,
    ].filter(Boolean).join(' · '),
  };
}

export function buildTemplateModalKeys(template) {
  const baseKeys = template.keys ?? (template.keyPaths ?? []).map((key) => ({
    key,
    defaultValue: getValueAtPath(template.parsedContent, key),
  }));
  const activeOverrides = new Map(
    (template.overrides ?? [])
      .filter((override) => !(override.isDeleted ?? override.deleted))
      .filter((override) => !override.templateId || override.templateId === (template.templateId ?? template.id))
      .map((override) => [override.configKey, override.value]),
  );
  const keyNames = Array.from(new Set([
    ...baseKeys.map((item) => item.key),
    ...activeOverrides.keys(),
  ].filter(Boolean)));

  return keyNames.map((key) => {
    const existing = baseKeys.find((item) => item.key === key) ?? { key };
    const hasOverride = existing.overridden || activeOverrides.has(key);
    const rawOverrideValue = activeOverrides.has(key) ? activeOverrides.get(key) : existing.rawOverrideValue;
    const baseValue = existing.baseValue ?? getValueAtPath(template.parsedContent, key);
    const effectiveValue = hasOverride
      ? formatProjectValue(rawOverrideValue ?? existing.effectiveValue ?? existing.defaultValue)
      : existing.effectiveValue ?? existing.defaultValue ?? baseValue;

    return {
      ...existing,
      baseValue,
      defaultValue: effectiveValue,
      effectiveValue,
      overrideValue: hasOverride ? effectiveValue : null,
      rawOverrideValue,
      overridden: hasOverride,
    };
  });
}

export function getValueAtPath(root, path) {
  return formatProjectValue(getConfigValue(root, path));
}

export function formatProjectValue(value) {
  if (value === undefined || value === null) return '-';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

export function templateTypeKey(section) {
  return section.templateType?.id ?? section.templateType?.code ?? section.templateType?.name ?? section.templateName;
}

export function getFactoryScopes(project) {
  return (project?.scopes ?? []).filter((item) => item.siteName && item.environmentName);
}

export function getLoadedScopeSections(scope, sectionsByScopeId) {
  if (!scope) return [];
  return sectionsByScopeId[scope.id] ?? scope.sections ?? [];
}

export function sortEnvironmentNames(values) {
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

export function compareText(left, right) {
  return String(left).localeCompare(String(right));
}

export function buildScopeTemplateDiff(leftSections = [], rightSections = []) {
  const leftByType = groupSectionsByType(leftSections);
  const rightByType = groupSectionsByType(rightSections);
  const keys = Array.from(new Set([...leftByType.keys(), ...rightByType.keys()])).sort((left, right) => {
    const leftName = leftByType.get(left)?.typeName ?? rightByType.get(left)?.typeName ?? left;
    const rightName = leftByType.get(right)?.typeName ?? rightByType.get(right)?.typeName ?? right;
    return leftName.localeCompare(rightName);
  });

  return keys.map((key) => {
    const left = leftByType.get(key)?.section ?? null;
    const right = rightByType.get(key)?.section ?? null;
    const same = Boolean(left && right && left.templateName === right.templateName);

    return {
      key,
      typeName: leftByType.get(key)?.typeName ?? rightByType.get(key)?.typeName ?? 'Template',
      tone: same ? 'same' : left && right ? 'changed' : left ? 'leftOnly' : 'rightOnly',
      left,
      right,
    };
  });
}

export function groupSectionsByType(sections = []) {
  const groups = new Map();
  sections.forEach((section) => {
    const key = section.templateType?.id ?? section.templateType?.code ?? section.templateType?.name ?? section.templateName;
    if (!key || groups.has(key)) return;
    groups.set(String(key), {
      typeName: section.templateType?.name ?? section.templateType?.code ?? 'Template',
      section,
    });
  });
  return groups;
}

export function scopeDiffToneClass(tone) {
  if (tone === 'same') return 'bg-emerald-50/70';
  if (tone === 'changed') return 'bg-amber-50/80';
  if (tone === 'leftOnly' || tone === 'rightOnly') return 'bg-rose-50/70';
  return 'bg-white';
}

export function scopeDiffBadgeVariant(tone) {
  if (tone === 'same') return 'green';
  if (tone === 'changed') return 'orange';
  return 'red';
}

export function scopeDiffLabel(tone) {
  if (tone === 'same') return 'same';
  if (tone === 'changed') return 'different';
  if (tone === 'leftOnly') return 'base only';
  if (tone === 'rightOnly') return 'compare only';
  return tone;
}

export const optionalProjectProp = () => null;
