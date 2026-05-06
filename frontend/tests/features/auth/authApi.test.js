import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../src/lib/httpClient.js', () => ({
  httpRequest: vi.fn(),
}));

import { httpRequest } from '../../../src/lib/httpClient.js';
import {
  listAdminUsers,
  login,
  me,
  register,
  roleOptions,
  updateAdminUserRoles,
  updateMyRoles,
} from '../../../src/features/auth/api/authApi.js';

describe('authApi', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('calls register with the expected route and payload', async () => {
    httpRequest.mockResolvedValue({ token: 'token' });

    await register({ username: 'alice', password: 'password123' });

    expect(httpRequest).toHaveBeenCalledWith('/api/auth/register', {
      method: 'POST',
      body: { username: 'alice', password: 'password123' },
    });
  });

  it('calls login with the expected route and payload', async () => {
    httpRequest.mockResolvedValue({ token: 'token' });

    await login({ username: 'alice', password: 'password123' });

    expect(httpRequest).toHaveBeenCalledWith('/api/auth/login', {
      method: 'POST',
      body: { username: 'alice', password: 'password123' },
    });
  });

  it('calls authenticated endpoints with bearer token', async () => {
    httpRequest.mockResolvedValue({});

    await me('token-1');
    await roleOptions('token-1');
    await listAdminUsers('token-1');
    await updateMyRoles('token-1', { roleSelections: [] });
    await updateAdminUserRoles('token-1', 'user-2', { roleSelections: [] });

    expect(httpRequest).toHaveBeenNthCalledWith(1, '/api/auth/me', {
      method: 'GET',
      token: 'token-1',
    });
    expect(httpRequest).toHaveBeenNthCalledWith(2, '/api/auth/role-options', {
      method: 'GET',
      token: 'token-1',
    });
    expect(httpRequest).toHaveBeenNthCalledWith(3, '/api/auth/admin/users', {
      method: 'GET',
      token: 'token-1',
    });
    expect(httpRequest).toHaveBeenNthCalledWith(4, '/api/auth/me/roles', {
      method: 'PUT',
      token: 'token-1',
      body: { roleSelections: [] },
    });
    expect(httpRequest).toHaveBeenNthCalledWith(5, '/api/auth/admin/users/user-2/roles', {
      method: 'PUT',
      token: 'token-1',
      body: { roleSelections: [] },
    });
  });
});
