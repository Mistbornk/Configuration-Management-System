import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../../../src/features/auth/hooks/useAuth.js', () => ({
  useAuth: vi.fn(),
}));

import { useAuth } from '../../../src/features/auth/hooks/useAuth.js';
import { AuthPage } from '../../../src/features/auth/pages/AuthPage.jsx';

describe('AuthPage', () => {
  it('switches between login and register tabs', () => {
    useAuth.mockReturnValue({
      login: vi.fn(),
      register: vi.fn(),
    });

    render(<AuthPage />);

    expect(screen.getByRole('button', { name: 'Sign In' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Register' }));
    expect(screen.getByRole('button', { name: 'Create Account' })).toBeInTheDocument();
  });

  it('uses quick admin login when available', async () => {
    const login = vi.fn().mockResolvedValue(undefined);
    const register = vi.fn();
    useAuth.mockReturnValue({ login, register });

    render(<AuthPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Admin_Test' }));

    await waitFor(() =>
      expect(login).toHaveBeenCalledWith({
        username: 'admin',
        password: 'admin',
      }),
    );
    expect(register).not.toHaveBeenCalled();
  });

  it('registers admin test account when login fails', async () => {
    const login = vi.fn().mockRejectedValue(new Error('missing admin'));
    const register = vi.fn().mockResolvedValue(undefined);
    useAuth.mockReturnValue({ login, register });

    render(<AuthPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Admin_Test' }));

    await waitFor(() =>
      expect(register).toHaveBeenCalledWith({
        username: 'admin',
        password: 'admin',
        roleSelections: [{ role: 'admin', projectId: null, scopeId: null }],
      }),
    );
  });
});
