import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { AuthContext } from '../../../src/features/auth/context/AuthProvider.jsx';
import { useAuth } from '../../../src/features/auth/hooks/useAuth.js';

describe('useAuth', () => {
  it('returns the auth context value', () => {
    const authValue = {
      user: { username: 'admin' },
      token: 'token',
    };

    const wrapper = ({ children }) => (
      <AuthContext.Provider value={authValue}>{children}</AuthContext.Provider>
    );

    const { result } = renderHook(() => useAuth(), { wrapper });

    expect(result.current).toBe(authValue);
  });

  it('throws when used outside AuthProvider', () => {
    expect(() => renderHook(() => useAuth())).toThrow(
      'useAuth must be used inside AuthProvider',
    );
  });
});
