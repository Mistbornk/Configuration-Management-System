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

  it('does not expose a default admin login or registration shortcut', () => {
    useAuth.mockReturnValue({ login: vi.fn(), register: vi.fn() });
    render(<AuthPage />);
    expect(screen.queryByRole('button', { name: 'Admin_Test' })).not.toBeInTheDocument();
  });
});
