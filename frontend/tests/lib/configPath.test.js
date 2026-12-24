import { expect, it } from 'vitest';
import { findConfigPath, getConfigValue, replaceConfigValue } from '../../src/lib/configPath.js';

const content = () => ({
  'spring.profiles.active': 'dev',
  spring: { name: 'app' },
  nested: { 'a.b': [{ 'c.d': 1 }], list: [[1, 2]] },
});

it('resolves nested, indexed and dotted keys against the document', () => {
  expect(getConfigValue(content(), 'spring.profiles.active')).toBe('dev');
  expect(getConfigValue(content(), 'spring.name')).toBe('app');
  expect(getConfigValue(content(), 'nested.a.b[0].c.d')).toBe(1);
  expect(findConfigPath(content(), 'nested.list[0][1]')).toEqual(['nested', 'list', 0, 1]);
});

it('reports missing paths instead of creating or guessing them', () => {
  const root = content();
  for (const path of ['', 'spring.profiles', 'spring.missing', 'nested.a.b[1]', 'spring.name.length', 'constructor']) {
    expect(findConfigPath(root, path)).toBeNull();
    expect(getConfigValue(root, path)).toBeUndefined();
    expect(replaceConfigValue(root, path, 'x')).toBe(false);
  }
  expect(root).toEqual(content());
});

it('replaces a dotted key without adding a nested copy', () => {
  const root = content();
  expect(replaceConfigValue(root, 'spring.profiles.active', 'prod')).toBe(true);
  expect(root).toEqual({ ...content(), 'spring.profiles.active': 'prod' });
});
