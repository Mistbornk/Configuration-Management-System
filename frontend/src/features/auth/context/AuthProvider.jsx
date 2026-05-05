import { createContext, useCallback, useEffect, useMemo, useState } from 'react';
import * as authApi from '../api/authApi.js';

const STORAGE_KEY = 'cloud_native_auth_session_v1';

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

function persistSession(session) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
}

function clearSession() {
  localStorage.removeItem(STORAGE_KEY);
}

export function AuthProvider({ children }) {
  const [state, setState] = useState({
    status: 'loading',
    token: null,
    user: null,
    roles: [],
    roleOptions: emptyRoleOptions(),
  });

  useEffect(() => {
    let isCancelled = false;

    const stored = readStoredSession();
    if (!stored?.token) {
      setState(unauthenticatedState());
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
        setState(toAuthenticatedState(nextSession.token, nextSession.user, nextSession.roles, nextSession.roleOptions));
      })
      .catch(() => {
        if (isCancelled) {
          return;
        }

        clearSession();
        setState(unauthenticatedState());
      });

    return () => {
      isCancelled = true;
    };
  }, []);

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
    setState(toAuthenticatedState(nextSession.token, nextSession.user, nextSession.roles, nextSession.roleOptions));

    return nextSession;
  }, []);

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
    setState(toAuthenticatedState(nextSession.token, nextSession.user, nextSession.roles, nextSession.roleOptions));

    return nextSession;
  }, []);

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
      setState(toAuthenticatedState(nextSession.token, nextSession.user, nextSession.roles, nextSession.roleOptions));
      return nextSession;
    },
    [state.token, state.roleOptions],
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
        setState(toAuthenticatedState(nextSession.token, nextSession.user, nextSession.roles, nextSession.roleOptions));
      }

      return updatedUser;
    },
    [state.token, state.user, state.roleOptions],
  );

  const logout = useCallback(() => {
    clearSession();
    setState(unauthenticatedState());
  }, []);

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
      logout,
    }),
    [state, login, register, updateRoles, listAdminUsers, updateAdminUserRoles, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
