import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider, AuthContext } from '../../../src/features/auth/context/AuthProvider.jsx';

vi.mock('../../../src/features/auth/api/authApi.js', () => ({
  login: vi.fn(),
  register: vi.fn(),
  me: vi.fn(),
  roleOptions: vi.fn(),
  updateMyRoles: vi.fn(),
  listAdminUsers: vi.fn(),
  updateAdminUserRoles: vi.fn(),
}));

import * as authApi from '../../../src/features/auth/api/authApi.js';
import { httpRequest } from '../../../src/lib/httpClient.js';

const AUTH_STORAGE_KEY = 'cloud_native_auth_session_v1';
const SAVED_SESSIONS_KEY = 'cloud_native_auth_saved_sessions_v1';

function TestConsumer() {
  return (
    <AuthContext.Consumer>
      {(value) => (
        <div>
          <div data-testid="status">{value.status}</div>
          <div data-testid="user">{value.user?.username ?? 'none'}</div>
          <div data-testid="saved-count">{value.savedAccounts.length}</div>
          <button onClick={() => value.login({ username: 'alice', password: 'password123' })}>login</button>
          <button
            onClick={() =>
              value.updateRoles([{ role: 'writer', projectId: null, scopeId: null }]).catch(() => {})
            }
          >
            update-roles
          </button>
          <button onClick={() => value.logout()}>logout</button>
          <button onClick={() => value.switchAccount('id:user-2').catch(() => {})}>switch-user-2</button>
        </div>
      )}
    </AuthContext.Consumer>
  );
}

function authResponse(token, username, roles = [{ role: 'reader', projectId: null, scopeId: null }]) {
  return {
    token,
    user: {
      id: username === 'bob' ? 'user-2' : 'user-1',
      username,
      isActive: true,
      createdAt: '2026-05-05T12:00:00',
      lastLoginAt: null,
    },
    roles,
  };
}

describe('AuthProvider', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  afterEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it('becomes unauthenticated when no stored session exists', async () => {
    render(
      <AuthProvider>
        <TestConsumer />
      </AuthProvider>,
    );

    expect(await screen.findByTestId('status')).toHaveTextContent('unauthenticated');
    expect(screen.getByTestId('user')).toHaveTextContent('none');
  });

  it('hydrates a valid stored session and persists it back to storage', async () => {
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify({ token: 'seed-token' }));
    authApi.me.mockResolvedValue(authResponse('seed-token', 'alice'));
    authApi.roleOptions.mockResolvedValue({ roles: ['reader'], projects: [], scopes: [] });

    render(
      <AuthProvider>
        <TestConsumer />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('status')).toHaveTextContent('authenticated');
      expect(screen.getByTestId('user')).toHaveTextContent('alice');
    });

    const stored = JSON.parse(localStorage.getItem(AUTH_STORAGE_KEY));
    expect(stored.token).toBe('seed-token');
    expect(JSON.parse(localStorage.getItem(SAVED_SESSIONS_KEY))).toHaveLength(1);
  });

  it('clears invalid stored session and saved session token', async () => {
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify({ token: 'expired-token' }));
    localStorage.setItem(
      SAVED_SESSIONS_KEY,
      JSON.stringify([
        {
          token: 'expired-token',
          user: { id: 'user-1', username: 'alice' },
          roles: [],
          roleOptions: { roles: [], projects: [], scopes: [] },
          lastUsedAt: '2026-05-05T12:00:00.000Z',
        },
      ]),
    );
    authApi.me.mockRejectedValue(new Error('expired'));
    authApi.roleOptions.mockResolvedValue({ roles: [], projects: [], scopes: [] });

    render(
      <AuthProvider>
        <TestConsumer />
      </AuthProvider>,
    );

    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('unauthenticated'));
    expect(localStorage.getItem(AUTH_STORAGE_KEY)).toBeNull();
    expect(JSON.parse(localStorage.getItem(SAVED_SESSIONS_KEY))).toEqual([]);
  });

  it('login persists session and saved accounts', async () => {
    authApi.login.mockResolvedValue(authResponse('token-alice', 'alice'));
    authApi.roleOptions.mockResolvedValue({ roles: ['reader'], projects: [], scopes: [] });

    render(
      <AuthProvider>
        <TestConsumer />
      </AuthProvider>,
    );

    fireEvent.click(await screen.findByText('login'));

    await waitFor(() => {
      expect(screen.getByTestId('status')).toHaveTextContent('authenticated');
      expect(screen.getByTestId('user')).toHaveTextContent('alice');
    });
    expect(JSON.parse(localStorage.getItem(AUTH_STORAGE_KEY)).token).toBe('token-alice');
    expect(JSON.parse(localStorage.getItem(SAVED_SESSIONS_KEY))).toHaveLength(1);
  });

  it('updateRoles replaces stored roles when authenticated', async () => {
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify({ token: 'seed-token' }));
    authApi.me.mockResolvedValue(authResponse('seed-token', 'alice'));
    authApi.roleOptions.mockResolvedValue({ roles: ['reader'], projects: [], scopes: [] });
    authApi.updateMyRoles.mockResolvedValue({
      user: authResponse('seed-token', 'alice').user,
      roles: [{ role: 'writer', projectId: null, scopeId: null }],
    });

    render(
      <AuthProvider>
        <TestConsumer />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('status')).toHaveTextContent('authenticated');
      expect(screen.getByTestId('user')).toHaveTextContent('alice');
    });
    fireEvent.click(screen.getByText('update-roles'));

    await waitFor(() => {
      const stored = JSON.parse(localStorage.getItem(AUTH_STORAGE_KEY));
      expect(stored.roles).toEqual([{ role: 'writer', projectId: null, scopeId: null }]);
    });
  });

  it('switches to another saved account and updates current session', async () => {
    localStorage.setItem(
      SAVED_SESSIONS_KEY,
      JSON.stringify([
        {
          token: 'token-alice',
          user: { id: 'user-1', username: 'alice' },
          roles: [{ role: 'reader', projectId: null, scopeId: null }],
          roleOptions: { roles: [], projects: [], scopes: [] },
          lastUsedAt: '2026-05-05T12:00:00.000Z',
        },
        {
          token: 'token-bob',
          user: { id: 'user-2', username: 'bob' },
          roles: [{ role: 'admin', projectId: null, scopeId: null }],
          roleOptions: { roles: [], projects: [], scopes: [] },
          lastUsedAt: '2026-05-06T12:00:00.000Z',
        },
      ]),
    );
    authApi.me.mockImplementation(async (token) => {
      if (token === 'token-bob') return authResponse('token-bob', 'bob', [{ role: 'admin', projectId: null, scopeId: null }]);
      return authResponse('token-alice', 'alice');
    });
    authApi.roleOptions.mockResolvedValue({ roles: ['admin'], projects: [], scopes: [] });

    render(
      <AuthProvider>
        <TestConsumer />
      </AuthProvider>,
    );

    expect(await screen.findByTestId('status')).toHaveTextContent('unauthenticated');
    expect(screen.getByTestId('saved-count')).toHaveTextContent('2');

    fireEvent.click(screen.getByText('switch-user-2'));

    await waitFor(() => expect(screen.getByTestId('user')).toHaveTextContent('bob'));
    expect(JSON.parse(localStorage.getItem(AUTH_STORAGE_KEY)).token).toBe('token-bob');
  });

  it('logout clears the current session', async () => {
    authApi.login.mockResolvedValue(authResponse('token-alice', 'alice'));
    authApi.roleOptions.mockResolvedValue({ roles: ['reader'], projects: [], scopes: [] });

    render(
      <AuthProvider>
        <TestConsumer />
      </AuthProvider>,
    );

    fireEvent.click(await screen.findByText('login'));
    await waitFor(() => {
      expect(screen.getByTestId('status')).toHaveTextContent('authenticated');
      expect(screen.getByTestId('user')).toHaveTextContent('alice');
    });

    fireEvent.click(screen.getByText('logout'));

    expect(screen.getByTestId('status')).toHaveTextContent('unauthenticated');
    expect(screen.getByTestId('saved-count')).toHaveTextContent('0');
    expect(localStorage.getItem(SAVED_SESSIONS_KEY)).not.toContain('token-alice');
    expect(localStorage.getItem(AUTH_STORAGE_KEY)).toBeNull();
  });

  it('returns to sign-in when the API rejects the current token, but not an older one', async () => {
    authApi.login.mockResolvedValue(authResponse('token-alice', 'alice'));
    authApi.roleOptions.mockResolvedValue({ roles: ['reader'], projects: [], scopes: [] });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: false, status: 401, headers: new Headers({ 'content-type': 'application/json' }), json: async () => ({ message: 'Unauthorized' }),
    }));
    try {
      render(<AuthProvider><TestConsumer /></AuthProvider>);
      fireEvent.click(await screen.findByText('login'));
      await waitFor(() => expect(screen.getByTestId('user')).toHaveTextContent('alice'));

      await expect(httpRequest('/api/projects', { token: 'previous-account' })).rejects.toThrow('Unauthorized');
      expect(screen.getByTestId('user')).toHaveTextContent('alice');
      await expect(httpRequest('/api/projects', { token: 'token-alice' })).rejects.toThrow('Unauthorized');
      await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('unauthenticated'));
      expect(localStorage.getItem(AUTH_STORAGE_KEY)).toBeNull();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
