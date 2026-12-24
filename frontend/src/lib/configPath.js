const ARRAY_ITEM = /^\[(\d+)\](.*)$/s;

/**
 * Resolves a key path such as `db.hosts[0].name` to the keys leading to it in `root`.
 * Field names may contain dots themselves (a flat `spring.profiles.active`), so the path is matched
 * against the document instead of being split. Returns null when the path does not exist.
 */
export function findConfigPath(root, path) {
  if (root === null || typeof root !== 'object' || !path) return null;

  if (Array.isArray(root)) {
    const match = ARRAY_ITEM.exec(path);
    const index = Number(match?.[1]);
    if (!match || index >= root.length) return null;
    return descend(root, index, match[2]);
  }

  if (Object.hasOwn(root, path)) return [path];
  for (const name of Object.keys(root)) {
    const separator = path[name.length];
    if (!path.startsWith(name) || (separator !== '.' && separator !== '[')) continue;
    const found = descend(root, name, path.slice(name.length));
    if (found) return found;
  }
  return null;
}

function descend(parent, key, rest) {
  if (!rest) return [key];
  const found = findConfigPath(parent[key], rest.startsWith('.') ? rest.slice(1) : rest);
  return found ? [key, ...found] : null;
}

/** Returns undefined when the path does not exist. */
export function getConfigValue(root, path) {
  return findConfigPath(root, path)?.reduce((current, key) => current[key], root);
}

/** Replaces an existing value in place. Returns false when the path does not exist. */
export function replaceConfigValue(root, path, value) {
  const keys = findConfigPath(root, path);
  if (!keys) return false;
  const parent = keys.slice(0, -1).reduce((current, key) => current[key], root);
  parent[keys.at(-1)] = value;
  return true;
}
