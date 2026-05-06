import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { RegisterForm } from '../../../src/features/auth/components/RegisterForm.jsx';

describe('RegisterForm', () => {
  it('validates required credentials', async () => {
    render(<RegisterForm onSubmit={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: 'Create Account' }));

    expect(await screen.findByText('Username and password are required.')).toBeInTheDocument();
  });

  it('validates minimum password length', async () => {
    render(<RegisterForm onSubmit={vi.fn()} />);

    fireEvent.change(screen.getByLabelText('Username'), { target: { value: 'alice' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'short' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create Account' }));

    expect(await screen.findByText('Password must be at least 8 characters.')).toBeInTheDocument();
  });

  it('rejects duplicate normalized role selections', async () => {
    render(<RegisterForm onSubmit={vi.fn()} />);

    fireEvent.change(screen.getByLabelText('Username'), { target: { value: 'alice' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'password123' } });
    fireEvent.click(screen.getByRole('button', { name: '+ Add Role' }));
    fireEvent.click(screen.getByRole('button', { name: '+ Add Role' }));
    fireEvent.click(screen.getByRole('button', { name: 'Create Account' }));

    expect(await screen.findByText('Duplicate role selections are not allowed.')).toBeInTheDocument();
  });

  it('normalizes blank ids to null before submit', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<RegisterForm onSubmit={onSubmit} />);

    fireEvent.change(screen.getByLabelText('Username'), { target: { value: '  alice  ' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'password123' } });
    fireEvent.click(screen.getByRole('button', { name: '+ Add Role' }));
    fireEvent.click(screen.getByRole('button', { name: 'Create Account' }));

    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({
        username: 'alice',
        password: 'password123',
        roleSelections: [{ role: 'reader', projectId: null, scopeId: null }],
      }),
    );
  });
});
