function hashSeed(str) {
  return str.split('').reduce((s, c) => (s * 31 + c.charCodeAt(0)) >>> 0, 0);
}

export function pickScope(project, key) {
  if (project.sites.length === 0 || project.environments.length === 0) return null;
  const h = hashSeed(project.name + '|' + key);
  const site = project.sites[h % project.sites.length];
  const env = project.environments[(h >> 3) % project.environments.length];
  return { site, env };
}

export function overridesAtScope(project, site, env) {
  return project.overrides.filter((key) => {
    const scope = pickScope(project, key);
    return scope && scope.site === site && scope.env === env;
  });
}
