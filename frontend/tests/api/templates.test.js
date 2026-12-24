import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../src/lib/httpClient.js', () => ({
  httpRequest: vi.fn(),
}));

import { httpRequest } from '../../src/lib/httpClient.js';
import {
  createTemplate,
  createTemplateType,
  deleteTemplateType,
  fetchTemplateTypes,
  fetchTemplates,
  normalizeTemplate,
  updateTemplateType,
} from '../../src/api/templates.js';

describe('templates api', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('fetchTemplates forwards bearer token and normalizes template rows', async () => {
    httpRequest.mockResolvedValue({ items: [
      {
        id: 'template-1',
        name: 'db-base.yaml',
        format: 'yaml',
        templateType: { id: 'type-db', code: 'db', name: 'DB' },
        parsedContent: { db: { timeout: '30s', ports: [5432] } },
      },
    ], nextPage: null });

    const templates = await fetchTemplates('token-1');

    expect(httpRequest).toHaveBeenCalledWith('/api/catalog/templates?page=0&size=50&q=', {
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

  it('manages template type API requests', async () => {
    httpRequest
      .mockResolvedValueOnce([{ id: 'type-db', code: 'db', name: 'DB' }])
      .mockResolvedValueOnce({ id: 'type-cache', code: 'cache', name: 'Cache' })
      .mockResolvedValueOnce({ id: 'type-cache', code: 'cache', name: 'Cache Config' })
      .mockResolvedValueOnce(undefined);

    await expect(fetchTemplateTypes('token-3')).resolves.toEqual([
      { id: 'type-db', code: 'db', name: 'DB' },
    ]);
    await expect(createTemplateType({ code: 'cache', name: 'Cache', description: 'Cache settings' }, 'token-4'))
      .resolves.toMatchObject({ id: 'type-cache' });
    await expect(updateTemplateType('type-cache', { name: 'Cache Config', description: '' }, 'token-5'))
      .resolves.toMatchObject({ name: 'Cache Config' });
    await deleteTemplateType('type-cache', 'token-6');

    expect(httpRequest).toHaveBeenNthCalledWith(1, '/api/template-types', {
      method: 'GET',
      token: 'token-3',
      headers: { Accept: 'application/json' },
    });
    expect(httpRequest).toHaveBeenNthCalledWith(2, '/api/template-types', {
      method: 'POST',
      token: 'token-4',
      headers: { Accept: 'application/json' },
      body: { code: 'cache', name: 'Cache', description: 'Cache settings' },
    });
    expect(httpRequest).toHaveBeenNthCalledWith(3, '/api/template-types/type-cache', {
      method: 'PUT',
      token: 'token-5',
      headers: { Accept: 'application/json' },
      body: { name: 'Cache Config', description: '' },
    });
    expect(httpRequest).toHaveBeenNthCalledWith(4, '/api/template-types/type-cache', {
      method: 'DELETE',
      token: 'token-6',
    });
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
