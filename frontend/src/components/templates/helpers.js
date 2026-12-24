
export function formatDateTimeToSecond(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value).slice(0, 19).replace('T', ' ');
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function buildTemplateTypeSummaries(templateTypes, templates) {
  const summaries = new Map();

  templateTypes.forEach((type) => {
    const id = getTemplateTypeId(type);
    if (!id) return;
    summaries.set(id, {
      id,
      name: type.name ?? type.code ?? 'Untitled type',
      description: type.description,
      count: 0,
      warningCount: 0,
    });
  });

  templates.forEach((template) => {
    const id = getTemplateTypeId(template.templateType);
    if (!id) return;
    if (!summaries.has(id)) {
      summaries.set(id, {
        id,
        name: template.templateType?.name ?? template.templateType?.code ?? 'Untitled type',
        description: template.templateType?.description,
        count: 0,
        warningCount: 0,
      });
    }
    const summary = summaries.get(id);
    summary.count += 1;
    if (template.keyConsistency && !template.keyConsistency.consistent) {
      summary.warningCount += 1;
    }
  });

  return Array.from(summaries.values()).sort((left, right) => left.name.localeCompare(right.name));
}

export function getTemplateTypeId(type) {
  const id = type?.id ?? type?.code ?? type?.name;
  return id == null ? null : String(id);
}

export function slugifyTemplateTypeCode(name) {
  const normalized = [];
  let previousUnderscore = false;
  for (const character of String(name ?? '').trim().toLowerCase()) {
    if ((character >= 'a' && character <= 'z') || (character >= '0' && character <= '9')) {
      normalized.push(character);
      previousUnderscore = false;
    } else if (!previousUnderscore) {
      normalized.push('_');
      previousUnderscore = true;
    }
  }
  while (normalized[0] === '_') normalized.shift();
  while (normalized.at(-1) === '_') normalized.pop();
  return normalized.join('');
}

export function uniqueTemplateTypeCode(name, templateTypes) {
  const baseCode = slugifyTemplateTypeCode(name);
  if (!baseCode) return '';

  const usedCodes = new Set(
    templateTypes
      .map((type) => String(type.code ?? '').toLowerCase())
      .filter(Boolean),
  );

  if (!usedCodes.has(baseCode)) return baseCode;

  let suffix = 2;
  let candidate = `${baseCode}_${suffix}`;
  while (usedCodes.has(candidate)) {
    suffix += 1;
    candidate = `${baseCode}_${suffix}`;
  }
  return candidate;
}

export function buildTemplateImpact(projects, template) {
  const templateId = normalizeId(template.id);
  const templateName = template.name;

  return projects
    .map((project) => {
      const selections = project.templateSelections ?? [];
      const directSelection = selections.find((selection) => templateMatches(selection, templateId, templateName));
      const nameSelection = (project.templates ?? []).includes(templateName);
      const scopes = findScopeTemplateMatches(project.scopes ?? [], templateId, templateName);

      if (!directSelection && !nameSelection && scopes.length === 0) {
        return null;
      }

      return {
        key: `${project.id ?? project.name}-project-default`,
        projectId: project.id,
        projectName: project.name ?? project.projectName ?? 'Untitled project',
        projectCode: project.code ?? project.projectCode ?? '—',
        siteName: scopes[0]?.siteName ?? 'Project default',
        siteCode: scopes[0]?.siteCode ?? 'default',
        environments: scopes.length ? scopes : [{
          key: `${project.id ?? project.name}-default-env`,
          scopeId: '—',
          environmentName: 'Default',
          environmentCode: 'default',
          priority: directSelection?.priority,
          overridden: false,
          overrideCount: 0,
        }],
      };
    })
    .filter(Boolean);
}

export function groupTemplateImpactRows(rows) {
  const groups = new Map();

  for (const row of rows ?? []) {
    const key = `${row.projectId}-${row.siteId ?? row.siteCode ?? row.siteName ?? 'global'}`;
    if (!groups.has(key)) {
      groups.set(key, {
        key,
        projectId: row.projectId,
        projectCode: row.projectCode,
        projectName: row.projectName,
        siteId: row.siteId,
        siteCode: row.siteCode,
        siteName: row.siteName ?? 'Global',
        environments: [],
      });
    }

    groups.get(key).environments.push({
      key: `${row.scopeId}-${row.environmentId ?? row.environmentCode ?? row.environmentName ?? 'default'}`,
      scopeId: row.scopeId,
      environmentId: row.environmentId,
      environmentCode: row.environmentCode,
      environmentName: row.environmentName ?? 'Default',
      priority: row.priority,
      overridden: Boolean(row.overridden),
      overrideCount: row.overrideCount ?? 0,
    });
  }

  return Array.from(groups.values());
}

export function groupImpactByProject(factoryGroups) {
  const projects = new Map();

  for (const factory of factoryGroups ?? []) {
    const projectKey = normalizeId(factory.projectId) || factory.projectName || factory.projectCode;
    if (!projects.has(projectKey)) {
      projects.set(projectKey, {
        key: projectKey,
        projectId: factory.projectId,
        projectCode: factory.projectCode,
        projectName: factory.projectName,
        factories: [],
        fileCount: 0,
      });
    }

    const project = projects.get(projectKey);
    project.factories.push(factory);
    project.fileCount += factory.environments.length;
  }

  return Array.from(projects.values());
}

export function findScopeTemplateMatches(scopes, templateId, templateName) {
  return scopes.flatMap((scope) => {
    const sections = scope.sections ?? scope.configSections ?? scope.templates ?? [];
    return sections
      .filter((section) => templateMatches(section, templateId, templateName))
      .map((section) => ({
        key: `${scope.id ?? scope.scopeId ?? 'scope'}-${section.templateId ?? section.templateName ?? section.id ?? templateName}`,
        scopeId: scope.id ?? scope.scopeId ?? '—',
        siteName: scope.siteName ?? scope.siteCode ?? 'Global',
        siteCode: scope.siteCode,
        environmentName: scope.environmentName ?? scope.environmentCode ?? 'Default',
        environmentCode: scope.environmentCode,
        priority: section.priority,
      }));
  });
}

export function templateMatches(candidate, templateId, templateName) {
  if (!candidate) return false;
  const candidateId = normalizeId(candidate.templateId ?? candidate.id);
  const candidateName = candidate.templateName ?? candidate.name;
  return (templateId && candidateId === templateId) || (templateName && candidateName === templateName);
}

export function normalizeId(value) {
  return value === undefined || value === null ? '' : String(value);
}
