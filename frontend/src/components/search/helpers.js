import { Layers, FolderTree, GitPullRequest, FileClock } from 'lucide-react';
import { formatConfigContent } from '../../lib/formatConfigContent.js';

export const TYPE_META = {
  Templates: { icon: Layers, variant: 'blue' },
  Projects: { icon: FolderTree, variant: 'green' },
  'Change Requests': { icon: GitPullRequest, variant: 'orange' },
  Audit: { icon: FileClock, variant: 'purple' },
};

export function buildSearchRecords({ projects, templates, changeRequests = [], auditSessions = [] }) {
  const templateRecords = templates.map((template) => ({
    id: `template-${template.id}`,
    sourceId: template.id,
    type: 'Templates',
    title: template.name,
    description: `${template.templateType?.name ?? 'Template'} value variant with ${template.keysCount ?? 0} detected keys. Updated ${formatDateTime(template.updatedAt)}.`,
    status: template.status,
    format: template.format,
    version: template.version,
    updatedAt: formatDateTime(template.updatedAt),
    templateType: template.templateType,
    templateTypeId: getTemplateTypeKey(template.templateType),
    keysCount: template.keysCount ?? 0,
    keys: template.keys ?? [],
    project: null,
    site: null,
    env: null,
    diffContent: formatConfigContent(template.format, template.rawContent, template.parsedContent),
    rawContent: template.rawContent,
    parsedContent: template.parsedContent,
  }));

  const projectRecords = projects.map((project) => {
    const templateRefs = collectProjectTemplateRefs(project, templateRecords);
    return {
      id: `project-${project.id ?? project.name}`,
      type: 'Projects',
      title: project.name,
      description: `${project.summary}. Template refs: ${templateRefs.map((ref) => ref.templateName).join(', ')}.`,
      status: project.owner,
      project: project.name,
      site: project.sites?.[0],
      env: project.environments?.[0],
      scopeCount: project.scopes?.length ?? 0,
      templateRefsCount: templateRefs.length,
      templateRefs,
    };
  });

  const requestRecords = changeRequests.map((request) => ({
    id: `request-${request.id}`,
    type: 'Change Requests',
    title: request.title,
    description: `${request.targetKind} change request · status ${request.status}. `
      + `Target: ${request.targetLabel}. Submitted by ${request.requesterName ?? 'unknown'}.`,
    status: request.status,
    project: null,
    site: null,
    env: null,
  }));

  const auditRecords = auditSessions.map((session) => {
    const firstChange = session.changes?.[0] ?? {};
    return {
      id: `audit-${session.id}`,
      type: 'Audit',
      title: `${session.id} · ${session.title}`,
      description: `${session.summary} Actor: ${session.actor?.name ?? 'Unknown'}.`,
      status: session.status,
      project: firstChange.project,
      site: firstChange.site,
      env: firstChange.env,
    };
  });

  return [
    ...templateRecords,
    ...projectRecords,
    ...requestRecords,
    ...auditRecords,
  ].map((record) => ({
    ...record,
    searchText: [
      record.type,
      record.title,
      record.description,
      record.status,
      record.project,
      record.site,
      record.env,
      record.format,
      record.templateType?.name,
      record.templateType?.code,
      record.rawContent,
      JSON.stringify(record.parsedContent ?? {}),
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase(),
  }));
}

export function buildTemplateTypeOptions(templateTypes, templates) {
  const byId = new Map();

  [...templateTypes, ...templates.map((template) => template.templateType)]
    .filter(Boolean)
    .forEach((type) => {
      const id = getTemplateTypeKey(type);
      if (!id || byId.has(id)) return;
      byId.set(id, {
        id,
        name: type.name ?? type.code ?? 'Untitled type',
      });
    });

  return Array.from(byId.values()).sort((left, right) => left.name.localeCompare(right.name));
}

export function getTemplateTypeKey(type) {
  const key = type?.id ?? type?.code ?? type?.name;
  return key == null ? null : String(key);
}

export function getDiffRole(record, selections) {
  const index = selections.findIndex((item) => item.id === record.id);
  if (index === 0) return 'Left';
  if (index === 1) return 'Right';
  return null;
}

export function collectProjectTemplateRefs(project, templateRecords) {
  const refs = new Map();
  const templatesById = new Map(templateRecords.map((record) => [normalizeKey(record.sourceId), record]));
  const templatesByName = new Map(templateRecords.map((record) => [record.title, record]));

  const addRef = (source, scopeLabel = 'Project default') => {
    if (!source) return;
    const templateName = source.templateName ?? source.name;
    const templateId = source.templateId ?? source.id;
    if (!templateName && !templateId) return;

    const matchedRecord = templatesById.get(normalizeKey(templateId)) ?? templatesByName.get(templateName);
    const type = source.templateType ?? matchedRecord?.templateType ?? {};
    const typeKey = getTemplateTypeKey(type) ?? 'unknown';
    const refKey = `${typeKey}:${normalizeKey(templateId) || templateName}`;

    if (!refs.has(refKey)) {
      refs.set(refKey, {
        key: refKey,
        typeKey,
        typeName: type.name ?? type.code ?? 'Untyped',
        templateId,
        templateName: templateName ?? matchedRecord?.title ?? 'Untitled template',
        status: source.status ?? matchedRecord?.status,
        format: source.format ?? matchedRecord?.format,
        scopeLabels: [],
        record: matchedRecord ?? buildTemplateRecordFromRef(source),
      });
    }

    const ref = refs.get(refKey);
    if (!ref.scopeLabels.includes(scopeLabel)) {
      ref.scopeLabels.push(scopeLabel);
    }
  };

  (project.templateSelections ?? []).forEach((selection) => addRef(selection));
  (project.scopes ?? []).forEach((scope) => {
    const scopeLabel = [scope.siteName, scope.environmentName].filter(Boolean).join(' / ') || 'Project scope';
    const sections = scope.sections ?? scope.configSections ?? scope.templates ?? [];
    sections.forEach((section) => addRef(section, scopeLabel));
  });

  return Array.from(refs.values()).sort((left, right) => (
    left.typeName.localeCompare(right.typeName) || left.templateName.localeCompare(right.templateName)
  ));
}

export function buildTemplateRecordFromRef(ref) {
  if (!ref.rawContent && !ref.parsedContent) return null;

  return {
    id: `template-ref-${ref.templateId ?? ref.templateName ?? ref.name}`,
    sourceId: ref.templateId ?? ref.id,
    type: 'Templates',
    title: ref.templateName ?? ref.name ?? 'Untitled template',
    description: `${ref.templateType?.name ?? 'Template'} referenced by a project scope.`,
    status: ref.status,
    format: ref.format,
    version: ref.version,
    updatedAt: formatDateTime(ref.updatedAt),
    templateType: ref.templateType,
    templateTypeId: getTemplateTypeKey(ref.templateType),
    keysCount: ref.keysCount ?? ref.keyPaths?.length ?? ref.keys?.length ?? 0,
    keys: ref.keys ?? (ref.keyPaths ?? []).map((key) => ({ key, defaultValue: lookupValue(ref.parsedContent, key) })),
    diffContent: formatConfigContent(ref.format, ref.rawContent, ref.parsedContent),
    rawContent: ref.rawContent,
    parsedContent: ref.parsedContent,
  };
}

export function buildProjectTemplateDiff(leftProject, rightProject) {
  const leftByType = groupRefsByType(leftProject.templateRefs);
  const rightByType = groupRefsByType(rightProject.templateRefs);
  const typeKeys = Array.from(new Set([...leftByType.keys(), ...rightByType.keys()])).sort((left, right) => {
    const leftName = leftByType.get(left)?.typeName ?? rightByType.get(left)?.typeName ?? left;
    const rightName = leftByType.get(right)?.typeName ?? rightByType.get(right)?.typeName ?? right;
    return leftName.localeCompare(rightName);
  });

  return typeKeys.map((typeKey) => {
    const left = leftByType.get(typeKey) ?? null;
    const right = rightByType.get(typeKey) ?? null;
    const leftNames = left?.items.map((item) => item.templateName).sort(compareText).join(', ') ?? '';
    const rightNames = right?.items.map((item) => item.templateName).sort(compareText).join(', ') ?? '';
    const same = Boolean(left && right && leftNames === rightNames);

    return {
      key: typeKey,
      typeName: left?.typeName ?? right?.typeName ?? 'Untyped',
      tone: same ? 'same' : left && right ? 'changed' : left ? 'leftOnly' : 'rightOnly',
      left: left ? summarizeProjectRefGroup(left) : null,
      right: right ? summarizeProjectRefGroup(right) : null,
    };
  });
}

export function groupRefsByType(refs = []) {
  const groups = new Map();
  refs.forEach((ref) => {
    if (!groups.has(ref.typeKey)) {
      groups.set(ref.typeKey, {
        typeKey: ref.typeKey,
        typeName: ref.typeName,
        items: [],
      });
    }
    groups.get(ref.typeKey).items.push(ref);
  });
  return groups;
}

export function summarizeProjectRefGroup(group) {
  const names = group.items.map((item) => item.templateName).sort(compareText);
  const scopeLabels = Array.from(new Set(group.items.flatMap((item) => item.scopeLabels))).sort(compareText);
  const firstViewable = group.items.find((item) => item.record)?.record ?? null;

  return {
    templateName: names.join(', '),
    scopeLabels,
    format: group.items.map((item) => item.format).filter(Boolean)[0],
    items: group.items,
    record: firstViewable,
  };
}

export function buildTemplateValueDiff(leftRecord, rightRecord) {
  const leftValues = flattenParsedValues(leftRecord.parsedContent);
  const rightValues = flattenParsedValues(rightRecord.parsedContent);
  const keys = Array.from(new Set([...leftValues.keys(), ...rightValues.keys()])).sort(compareText);

  return keys.map((key) => {
    const hasLeft = leftValues.has(key);
    const hasRight = rightValues.has(key);
    const leftText = hasLeft ? leftValues.get(key) : '';
    const rightText = hasRight ? rightValues.get(key) : '';
    const same = hasLeft && hasRight && leftText === rightText;

    return {
      left: {
        key,
        text: leftText,
        tone: same ? 'same' : hasRight ? 'changed' : 'removed',
      },
      right: {
        key,
        text: rightText,
        tone: same ? 'same' : hasLeft ? 'changed' : 'added',
      },
    };
  });
}

export function flattenParsedValues(value, path = [], output = new Map()) {
  if (Array.isArray(value)) {
    if (value.length === 0) {
      output.set(formatKeyPath(path), '[]');
      return output;
    }

    value.forEach((item, index) => flattenParsedValues(item, [...path, `[${index}]`], output));
    return output;
  }

  if (value && typeof value === 'object') {
    const entries = Object.entries(value);
    if (entries.length === 0) {
      output.set(formatKeyPath(path), '{}');
      return output;
    }

    entries.forEach(([key, child]) => flattenParsedValues(child, [...path, key], output));
    return output;
  }

  output.set(formatKeyPath(path), stringifyDiffValue(value));
  return output;
}

export function formatKeyPath(path) {
  if (path.length === 0) return '(root)';
  return path.join('.').replaceAll('.[', '[');
}

export function stringifyDiffValue(value) {
  if (value === null) return 'null';
  if (value === undefined) return '';
  if (typeof value === 'string') return value;
  return JSON.stringify(value);
}

export function diffToneClass(tone) {
  if (tone === 'same') return 'bg-emerald-50';
  if (tone === 'removed' || tone === 'added' || tone === 'changed') return 'bg-rose-50';
  return 'bg-white';
}

export function projectDiffToneClass(tone) {
  if (tone === 'same') return 'bg-emerald-50/70';
  if (tone === 'changed') return 'bg-amber-50/80';
  if (tone === 'leftOnly' || tone === 'rightOnly') return 'bg-rose-50/70';
  return 'bg-white';
}

export function projectDiffBadgeVariant(tone) {
  if (tone === 'same') return 'green';
  if (tone === 'changed') return 'orange';
  return 'red';
}

export function projectDiffLabel(tone) {
  if (tone === 'same') return 'same';
  if (tone === 'changed') return 'different';
  if (tone === 'leftOnly') return 'left only';
  if (tone === 'rightOnly') return 'right only';
  return tone;
}

export function normalizeKey(value) {
  return value === undefined || value === null ? '' : String(value);
}

export function lookupValue(root, path) {
  if (!root || !path) return '-';

  const segments = path.replaceAll('[', '.[').split('.').filter(Boolean);
  let current = root;
  for (const segment of segments) {
    if (segment.startsWith('[')) {
      current = Array.isArray(current) ? current[Number(segment.slice(1, -1))] : undefined;
    } else {
      current = current?.[segment];
    }

    if (current === undefined || current === null) return '-';
  }

  return typeof current === 'object' ? JSON.stringify(current) : String(current);
}

export function compareText(left, right) {
  return String(left).localeCompare(String(right));
}

export function formatDateTime(value) {
  if (!value) return 'unknown time';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString();
}
