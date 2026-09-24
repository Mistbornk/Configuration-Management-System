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
    // jsdom and Node provide different Blob implementations. Read the returned
    // blob directly instead of passing it through Node's Response constructor.
    const content = typeof result.blob.text === 'function'
      ? await result.blob.text()
      : await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(reader.error);
        reader.readAsText(result.blob);
      });
    expect(content).toBe('application.port=8080\\n');
    expect(fetch).toHaveBeenCalledWith('http://localhost:8080/api/exports/download', expect.objectContaining({
      method: 'POST',
      headers: expect.objectContaining({
        Authorization: 'Bearer token-1',
      }),
    }));
  });

  it('supports object tokens and UTF-8 filenames when downloading exports', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response('server.port=8080\n', {
      status: 200,
      headers: {
        'Content-Type': 'text/plain',
        'Content-Disposition': "attachment; filename*=UTF-8''core%20api.yaml",
      },
    }));

    const result = await downloadExport({
      projectId: 'project-1',
      scopeId: 'scope-1',
      format: 'YAML',
    }, { token: 'token-2' });

    expect(result.filename).toBe('core api.yaml');
    expect(fetch).toHaveBeenCalledWith('http://localhost:8080/api/exports/download', expect.objectContaining({
      headers: expect.objectContaining({
        Authorization: 'Bearer token-2',
      }),
    }));
  });

  it('uses the default export error message for non-JSON failures', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response('bad gateway', {
      status: 502,
      headers: { 'Content-Type': 'text/plain' },
    }));

    await expect(downloadExport({
      projectId: 'project-1',
      scopeId: 'scope-1',
      format: 'TOML',
    }, null)).rejects.toThrow('Export failed with status 502');
  });

});
