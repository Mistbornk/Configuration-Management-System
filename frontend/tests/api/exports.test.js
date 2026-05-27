import { afterEach, describe, expect, it, vi } from 'vitest';
import { downloadExport, previewExport } from '../../src/api/exports.js';

describe('exports API', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('posts export preview requests to the backend', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response(JSON.stringify({
      filename: 'core-api-prod.yaml',
      content: 'application:\\n  port: 8080\\n',
    }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    }));

    const result = await previewExport({
      projectId: 'project-1',
      scopeId: 'scope-1',
      format: 'YAML',
    }, 'token-1');

    expect(result.filename).toBe('core-api-prod.yaml');
    expect(fetch).toHaveBeenCalledWith('http://localhost:8080/api/exports/preview', expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({
        projectId: 'project-1',
        scopeId: 'scope-1',
        format: 'yaml',
      }),
    }));
  });

  it('downloads backend-generated export files', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response('application.port=8080\\n', {
      status: 200,
      headers: {
        'Content-Type': 'text/plain',
        'Content-Disposition': 'attachment; filename="core-api-prod.properties"',
      },
    }));

    const result = await downloadExport({
      projectId: 'project-1',
      scopeId: 'scope-1',
      format: 'Properties',
    }, 'Bearer token-1');

    expect(result.filename).toBe('core-api-prod.properties');
    expect(await new Response(result.blob).text()).toBe('application.port=8080\\n');
    expect(fetch).toHaveBeenCalledWith('http://localhost:8080/api/exports/download', expect.objectContaining({
      method: 'POST',
      headers: expect.objectContaining({
        Authorization: 'Bearer token-1',
      }),
    }));
  });
});
