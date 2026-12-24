import { createContext, useCallback, useEffect, useMemo, useState } from 'react';
import * as authApi from '../api/authApi.js';
import { onSessionRejected } from '../../../lib/httpClient.js';

const STORAGE_KEY = 'cloud_native_auth_session_v1';
const SAVED_SESSIONS_KEY = 'cloud_native_auth_saved_sessions_v1';
const MAX_SAVED_SESSIONS = 10;

export const AuthContext = createContext(null);

function emptyRoleOptions() {
  return {
    roles: [],
    projects: [],
    scopes: [],
  };
}

function unauthenticatedState() {
  return {
    status: 'unauthenticated',
    token: null,
    user: null,
    roles: [],
    roleOptions: emptyRoleOptions(),
  };
}

function toAuthenticatedState(token, user, roles, roleOptions) {
  return {
    status: 'authenticated',
    token,
    user,
    roles: roles ?? [],
    roleOptions: roleOptions ?? emptyRoleOptions(),
  };
}

function readStoredSession() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    return null;
  }

  try {
    const parsed = JSON.parse(raw);
    if (!parsed?.token) {
      return null;
    }

    return parsed;
  } catch {
    return null;
  }
}

function sessionKeyFor(session) {
  if (session?.user?.id) {
    return `id:${session.user.id}`;
  }

  if (session?.user?.username) {
    return `name:${session.user.username.toLowerCase()}`;
  }

  return null;
}

function normalizeSavedSession(session) {
  if (!session?.token || !session?.user?.username) {
    return null;
  }

  return {
    token: session.token,
    user: session.user,
    roles: Array.isArray(session.roles) ? session.roles : [],
    roleOptions: session.roleOptions ?? emptyRoleOptions(),
    lastUsedAt: typeof session.lastUsedAt === 'string' ? session.lastUsedAt : new Date().toISOString(),
  };
}

function sortSavedSessions(savedSessions) {
  return [...savedSessions]
    .sort((left, right) => {
      const leftTime = Date.parse(left.lastUsedAt ?? '') || 0;
      const rightTime = Date.parse(right.lastUsedAt ?? '') || 0;
      return rightTime - leftTime;
    })
    .slice(0, MAX_SAVED_SESSIONS);
}

function readSavedSessions() {
  const raw = localStorage.getItem(SAVED_SESSIONS_KEY);
  if (!raw) {
    return [];
  }

  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }

    return sortSavedSessions(parsed.map(normalizeSavedSession).filter(Boolean));
  } catch {
    return [];
  }
}

function persistSavedSessions(savedSessions) {
  localStorage.setItem(SAVED_SESSIONS_KEY, JSON.stringify(sortSavedSessions(savedSessions)));
}

function upsertSavedSession(savedSessions, session) {
  const normalized = normalizeSavedSession({
    ...session,
    lastUsedAt: new Date().toISOString(),
  });
  if (!normalized) {
    return savedSessions;
  }

  const key = sessionKeyFor(normalized);
  if (!key) {
    return savedSessions;
  }

  return sortSavedSessions([normalized, ...savedSessions.filter((item) => sessionKeyFor(item) !== key)]);
}

function persistSession(session) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
}

function clearSession() {
  localStorage.removeItem(STORAGE_KEY);
}

export function AuthProvider({ children }) {
  const [savedSessions, setSavedSessions] = useState(() => readSavedSessions());
  const [state, setState] = useState({
    status: 'loading',
    token: null,
    user: null,
    roles: [],
    roleOptions: emptyRoleOptions(),
  });

  const replaceSavedSessions = useCallback((updater) => {
    setSavedSessions((previous) => {
      const next = sortSavedSessions(updater(previous));
      persistSavedSessions(next);
      return next;
    });
  }, []);

  const saveSession = useCallback(
    (session) => {
      replaceSavedSessions((previous) => upsertSavedSession(previous, session));
    },
    [replaceSavedSessions],
  );

  const removeSavedSessionByToken = useCallback(
    (token) => {
      replaceSavedSessions((previous) => previous.filter((item) => item.token !== token));
    },
    [replaceSavedSessions],
  );

  const removeSavedSessionByKey = useCallback(
    (sessionKey) => {
      replaceSavedSessions((previous) => previous.filter((item) => sessionKeyFor(item) !== sessionKey));
    },
    [replaceSavedSessions],
  );

  useEffect(() => {
    let isCancelled = false;

    const stored = readStoredSession();
    if (!stored?.token) {
      setState((current) => (
        current.status === 'loading' ? unauthenticatedState() : current
      ));
      return () => {
        isCancelled = true;
      };
    }

    Promise.all([authApi.me(stored.token), authApi.roleOptions(stored.token).catch(() => emptyRoleOptions())])
      .then(([profile, roleOptions]) => {
        if (isCancelled) {
          return;
        }

        const nextSession = {
          token: stored.token,
          user: profile.user,
          roles: profile.roles ?? [],
          roleOptions,
        };
        persistSession(nextSession);
        saveSession(nextSession);
        setState(toAuthenticatedState(nextSession.token, nextSession.user, nextSession.roles, nextSession.roleOptions));
      })
      .catch(() => {
        if (isCancelled) {
          return;
        }

        clearSession();
        removeSavedSessionByToken(stored.token);
        setState(unauthenticatedState());
      });

    return () => {
      isCancelled = true;
    };
  }, [removeSavedSessionByToken, saveSession]);

  const login = useCallback(async (credentials) => {
    const response = await authApi.login(credentials);
    const roleOptions = await authApi.roleOptions(response.token).catch(() => emptyRoleOptions());
    const nextSession = {
      token: response.token,
      user: response.user,
      roles: response.roles ?? [],
      roleOptions,
    };

    persistSession(nextSession);
    saveSession(nextSession);
    setState(toAuthenticatedState(nextSession.token, nextSession.user, nextSession.roles, nextSession.roleOptions));

    return nextSession;
  }, [saveSession]);

  const register = useCallback(async (payload) => {
    const response = await authApi.register(payload);
    const roleOptions = await authApi.roleOptions(response.token).catch(() => emptyRoleOptions());
    const nextSession = {
      token: response.token,
      user: response.user,
      roles: response.roles ?? [],
      roleOptions,
    };

    persistSession(nextSession);
    saveSession(nextSession);
    setState(toAuthenticatedState(nextSession.token, nextSession.user, nextSession.roles, nextSession.roleOptions));

    return nextSession;
  }, [saveSession]);

  const updateRoles = useCallback(
    async (roleSelections) => {
      if (!state.token) {
        throw new Error('Not authenticated');
      }

      const profile = await authApi.updateMyRoles(state.token, {
        roleSelections,
      });
      const nextSession = {
        token: state.token,
        user: profile.user,
        roles: profile.roles ?? [],
        roleOptions: state.roleOptions ?? emptyRoleOptions(),
      };

      persistSession(nextSession);
      saveSession(nextSession);
      setState(toAuthenticatedState(nextSession.token, nextSession.user, nextSession.roles, nextSession.roleOptions));
      return nextSession;
    },
    [saveSession, state.token, state.roleOptions],
  );

  const listAdminUsers = useCallback(async () => {
    if (!state.token) {
      throw new Error('Not authenticated');
    }

    return authApi.listAdminUsers(state.token);
  }, [state.token]);

  const updateAdminUserRoles = useCallback(
    async (userId, roleSelections) => {
      if (!state.token) {
        throw new Error('Not authenticated');
      }

      const updatedUser = await authApi.updateAdminUserRoles(state.token, userId, {
        roleSelections,
      });

      if (state.user?.id === updatedUser?.user?.id) {
        const nextSession = {
          token: state.token,
          user: updatedUser.user,
          roles: updatedUser.roles ?? [],
          roleOptions: state.roleOptions ?? emptyRoleOptions(),
        };
        persistSession(nextSession);
        saveSession(nextSession);
        setState(toAuthenticatedState(nextSession.token, nextSession.user, nextSession.roles, nextSession.roleOptions));
      }

      return updatedUser;
    },
    [saveSession, state.token, state.user, state.roleOptions],
  );

  const switchAccount = useCallback(
    async (sessionKey) => {
      const candidate = savedSessions.find((item) => sessionKeyFor(item) === sessionKey);
      if (!candidate?.token) {
        throw new Error('Saved account not found.');
      }

      try {
        const [profile, roleOptions] = await Promise.all([
          authApi.me(candidate.token),
          authApi.roleOptions(candidate.token).catch(() => emptyRoleOptions()),
        ]);

        const nextSession = {
          token: candidate.token,
          user: profile.user,
          roles: profile.roles ?? [],
          roleOptions,
        };

        persistSession(nextSession);
        saveSession(nextSession);
        setState(toAuthenticatedState(nextSession.token, nextSession.user, nextSession.roles, nextSession.roleOptions));
        return nextSession;
      } catch {
        removeSavedSessionByKey(sessionKey);
        throw new Error('Saved session expired. Please sign in again.');
      }
    },
    [removeSavedSessionByKey, saveSession, savedSessions],
  );

  const savedAccounts = useMemo(() => {
    const currentKey = sessionKeyFor({ user: state.user });
    return savedSessions
      .map((session) => {
        const sessionKey = sessionKeyFor(session);
        if (!sessionKey) {
          return null;
        }

        return {
          sessionKey,
          user: session.user,
          roles: session.roles ?? [],
          lastUsedAt: session.lastUsedAt,
          isCurrent: currentKey != null && sessionKey === currentKey,
        };
      })
      .filter(Boolean);
  }, [savedSessions, state.user]);

  const logout = useCallback(() => {
    clearSession();
    if (state.token) {
      removeSavedSessionByToken(state.token);
    }
    setState(unauthenticatedState());
  }, [removeSavedSessionByToken, state.token]);

  // An expired token ends the session, unless the user has switched to another account meanwhile.
  useEffect(() => {
    if (!state.token) {
      return undefined;
    }
    return onSessionRejected((token) => {
      if (token === state.token) {
        logout();
      }
    });
  }, [logout, state.token]);

  const value = useMemo(
    () => ({
      ...state,
      isLoading: state.status === 'loading',
      isAuthenticated: state.status === 'authenticated',
      login,
      register,
      updateRoles,
      listAdminUsers,
      updateAdminUserRoles,
      savedAccounts,
      switchAccount,
      logout,
    }),
    [state, login, register, updateRoles, listAdminUsers, updateAdminUserRoles, savedAccounts, switchAccount, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
