import { pickScope } from './scope.js';

export function analyzeKey(keyName, templates, projects) {
  const sources = templates.filter((t) => t.keys.some((k) => k.key === keyName));
  const sourceNames = new Set(sources.map((t) => t.name));

  const inheritedBy = projects
    .map((p) => {
      const viaTemplates = p.templates.filter((tn) => sourceNames.has(tn));
      if (viaTemplates.length === 0) return null;
      return { project: p, viaTemplates };
    })
    .filter(Boolean);

  const overrides = projects
    .filter((p) => p.overrides.includes(keyName))
    .map((p) => {
      const scope = pickScope(p, keyName);
      const sourceTemplate = sources.find((s) => p.templates.includes(s.name));
      const defaultValue =
        sourceTemplate?.keys.find((k) => k.key === keyName)?.defaultValue ?? '—';
      return {
        project: p.name,
        site: scope?.site ?? null,
        env: scope?.env ?? null,
        defaultValue,
      };
    });

  return {
    sources,
    inheritedBy,
    overrides,
    totals: {
      sources: sources.length,
      inheritedProjects: inheritedBy.length,
      overrideScopes: overrides.length,
      overrideProjects: new Set(overrides.map((o) => o.project)).size,
    },
  };
}
