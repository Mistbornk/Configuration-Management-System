import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../src/lib/httpClient.js', () => ({
  httpRequest: vi.fn(),
}));

import { httpRequest } from '../../src/lib/httpClient.js';
import {
  addChangeRequestComment,
  approveChangeRequest,
  createChangeRequest,
  fetchChangeRequestDetail,
  fetchChangeRequests,
  rejectChangeRequest,
} from '../../src/api/changeRequests.js';

describe('change requests api', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('fetchChangeRequests calls the list endpoint', async () => {
    httpRequest.mockResolvedValue([]);

    await fetchChangeRequests('token-1');

    expect(httpRequest).toHaveBeenCalledWith('/api/change-requests', {
      method: 'GET',
      token: 'token-1',
      headers: { Accept: 'application/json' },
    });
  });

  it('fetchChangeRequestDetail calls the detail endpoint', async () => {
    httpRequest.mockResolvedValue({});

    await fetchChangeRequestDetail('cr-1', 'token-2');

    expect(httpRequest).toHaveBeenCalledWith('/api/change-requests/cr-1', {
      method: 'GET',
      token: 'token-2',
      headers: { Accept: 'application/json' },
    });
  });

  it('createChangeRequest posts the payload', async () => {
    httpRequest.mockResolvedValue({});
    const payload = { targetKind: 'template', configurationId: 'tpl-1', title: 'x', action: 'delete' };

    await createChangeRequest(payload, 'token-3');

    expect(httpRequest).toHaveBeenCalledWith('/api/change-requests', {
      method: 'POST',
      token: 'token-3',
      headers: { Accept: 'application/json' },
      body: payload,
    });
  });

  it('approveChangeRequest posts notes to the approve endpoint', async () => {
    httpRequest.mockResolvedValue({});

    await approveChangeRequest('cr-2', 'looks good', 'token-4');

    expect(httpRequest).toHaveBeenCalledWith('/api/change-requests/cr-2/approve', {
      method: 'POST',
      token: 'token-4',
      headers: { Accept: 'application/json' },
      body: { notes: 'looks good' },
    });
  });

  it('rejectChangeRequest posts notes to the reject endpoint', async () => {
    httpRequest.mockResolvedValue({});

    await rejectChangeRequest('cr-3', null, 'token-5');

    expect(httpRequest).toHaveBeenCalledWith('/api/change-requests/cr-3/reject', {
      method: 'POST',
      token: 'token-5',
      headers: { Accept: 'application/json' },
      body: { notes: null },
    });
  });

  it('addChangeRequestComment posts the comment body', async () => {
    httpRequest.mockResolvedValue({});

    await addChangeRequestComment('cr-4', 'a note', 'token-6');

    expect(httpRequest).toHaveBeenCalledWith('/api/change-requests/cr-4/comments', {
      method: 'POST',
      token: 'token-6',
      headers: { Accept: 'application/json' },
      body: { body: 'a note' },
    });
  });
});
