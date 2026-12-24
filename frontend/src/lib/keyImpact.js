export function analyzeKey(keyName, templates, projects) {
  const sources = templates.filter((template) => template.keys.some((key) => key.key === keyName));
  const sourceIds = new Set(sources.map((template) => template.id));
  const sourceNames = new Set(sources.map((template) => template.name));
  const inheritedBy = projects.flatMap((project) => {
    const viaTemplates = (project.templates ?? []).filter((name) => sourceNames.has(name));
    const scopeUsesTemplate = (project.scopes ?? []).some((scope) =>
      scope.sections?.some((section) => sourceIds.has(section.templateId)));
    return viaTemplates.length || scopeUsesTemplate ? [{ project, viaTemplates }] : [];
  });
  const overrides = projects.flatMap((project) => (project.scopes ?? []).flatMap((scope) =>
    (scope.sections ?? []).filter((section) => sourceIds.has(section.templateId)).flatMap((section) =>
      (section.overrides ?? []).filter((override) => !override.isDeleted && override.configKey === keyName
        && (!override.templateId || override.templateId === section.templateId)).map((override) => ({
        project: project.name, site: scope.siteName, env: scope.environmentName,
        defaultValue: typeof override.value === 'object' ? JSON.stringify(override.value) : String(override.value),
      })))));
  return { sources, inheritedBy, overrides, totals: {
    sources: sources.length, inheritedProjects: inheritedBy.length,
    overrideScopes: overrides.length, overrideProjects: new Set(overrides.map((row) => row.project)).size,
  } };
}
