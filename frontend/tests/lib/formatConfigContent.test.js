import { describe, expect, it } from 'vitest';

import {
  formatConfigContent,
  formatParsedContent,
} from '../../src/lib/formatConfigContent.js';

describe('formatConfigContent', () => {
  it('pretty prints valid JSON raw content', () => {
    expect(formatConfigContent('json', '{"enabled":true}', null)).toBe(
      JSON.stringify({ enabled: true }, null, 2),
    );
  });

  it('falls back to parsed content when JSON raw content is invalid', () => {
    expect(formatConfigContent('json', '{bad json', { retry: 3 })).toBe(
      JSON.stringify({ retry: 3 }, null, 2),
    );
  });

  it('returns raw content for non-json formats', () => {
    expect(formatConfigContent('yaml', 'enabled: true', { enabled: false })).toBe(
      'enabled: true',
    );
  });

  it('formats parsed content when raw content is missing', () => {
    expect(formatConfigContent(null, null, { nested: { value: 1 } })).toBe(
      JSON.stringify({ nested: { value: 1 } }, null, 2),
    );
  });

  it('returns an empty string for missing parsed content', () => {
    expect(formatParsedContent(undefined)).toBe('');
    expect(formatParsedContent(null)).toBe('');
  });
});
