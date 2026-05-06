import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../src/lib/httpClient.js', () => ({
  httpRequest: vi.fn(),
}));

import { httpRequest } from '../../src/lib/httpClient.js';
import {
  createTemplate,
  fetchTemplates,
  normalizeTemplate,
} from '../../src/api/templates.js';

describe('templates api', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('fetchTemplates forwards bearer token and normalizes template rows', async () => {
    httpRequest.mockResolvedValue([
      {
        id: 'template-1',
        name: 'db-base.yaml',
        format: 'yaml',
        templateType: { id: 'type-db', code: 'db', name: 'DB' },
        parsedContent: { db: { timeout: '30s', ports: [5432] } },
      },
    ]);

    const templates = await fetchTemplates('token-1');

    expect(httpRequest).toHaveBeenCalledWith('/api/templates', {
      method: 'GET',
      token: 'token-1',
      headers: {
        Accept: 'application/json',
      },
    });
    expect(templates[0].description).toBe('YAML DB value variant');
    expect(templates[0].keys).toEqual([
      { key: 'db.timeout', defaultValue: '30s', overridable: true },
      { key: 'db.ports[0]', defaultValue: '5432', overridable: true },
    ]);
    expect(templates[0].keysCount).toBe(2);
  });

  it('createTemplate forwards body and token then normalizes result', async () => {
    httpRequest.mockResolvedValue({
      id: 'template-2',
        name: 'cache.yaml',
        format: 'yaml',
        templateType: { id: 'type-cache', code: 'cache', name: 'Cache' },
        parsedContent: { cache: { ttl: '60s' } },
    });

    const created = await createTemplate(
      { name: 'cache.yaml', format: 'yaml', rawContent: 'cache:\n  ttl: 60s', templateTypeId: 'type-cache' },
      'token-2',
    );

    expect(httpRequest).toHaveBeenCalledWith('/api/templates', {
      method: 'POST',
      token: 'token-2',
      headers: {
        Accept: 'application/json',
      },
      body: {
        name: 'cache.yaml',
        format: 'yaml',
        rawContent: 'cache:\n  ttl: 60s',
        templateTypeId: 'type-cache',
        createdBy: null,
      },
    });
    expect(created.keys).toEqual([
      { key: 'cache.ttl', defaultValue: '60s', overridable: true },
    ]);
  });

  it('normalizeTemplate handles null parsed content safely', () => {
    const normalized = normalizeTemplate({
      id: 'template-3',
      name: 'empty.yaml',
      format: 'yaml',
      parsedContent: null,
    });

    expect(normalized.description).toBe('YAML template value variant');
    expect(normalized.keys).toEqual([]);
    expect(normalized.keysCount).toBe(0);
    expect(normalized.overridable).toBe(0);
  });
});
