// Guard the feature boundaries that allow page-level lazy loading.
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { expect, it } from 'vitest';

it('keeps shared components independent of pages and static imports acyclic', () => {
  const root = resolve('src');
  const graph = new Map();
  function scan(directory) {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const file = resolve(directory, entry.name);
      if (entry.isDirectory()) scan(file);
      else if (/\.[jt]sx?$/.test(file)) {
        const source = readFileSync(file, 'utf8');
        const dependencies = [...source.matchAll(/from\s+['"]([^'"]+)['"]/g)]
          .map(match => match[1]).filter(path => path.startsWith('.'))
          .map(path => resolve(dirname(file), path));
        if (file.includes('/components/')) expect(dependencies.filter(path => path.includes('/pages/'))).toEqual([]);
        graph.set(file, dependencies);
      }
    }
  }
  scan(root);
  const visited = new Set();
  function visit(file, trail = []) {
    expect(trail, `Import cycle: ${[...trail, file].join(' → ')}`).not.toContain(file);
    if (visited.has(file)) return;
    visited.add(file);
    for (const dependency of graph.get(file) ?? []) visit(dependency, [...trail, file]);
  }
  for (const file of graph.keys()) visit(file);
});
