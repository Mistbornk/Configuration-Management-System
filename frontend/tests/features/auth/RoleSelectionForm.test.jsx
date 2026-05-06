import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  createDefaultRoleSelection,
  RoleSelectionForm,
} from '../../../src/features/auth/components/RoleSelectionForm.jsx';

describe('RoleSelectionForm', () => {
  it('shows empty state when there are no rows', () => {
    render(<RoleSelectionForm value={[]} onChange={vi.fn()} errorMessage="" />);

    expect(screen.getByText(/No role rows/)).toBeInTheDocument();
  });

  it('adds a default role row', () => {
    const onChange = vi.fn();
    render(<RoleSelectionForm value={[]} onChange={onChange} errorMessage="" />);

    fireEvent.click(screen.getByRole('button', { name: '+ Add Role' }));

    expect(onChange).toHaveBeenCalledWith([createDefaultRoleSelection()]);
  });

  it('updates row fields and removes rows', () => {
    const onChange = vi.fn();
    render(
      <RoleSelectionForm
        value={[{ role: 'reader', projectId: '', scopeId: '' }]}
        onChange={onChange}
        errorMessage=""
      />,
    );

    fireEvent.change(screen.getByDisplayValue('reader'), { target: { value: 'admin' } });
    expect(onChange).toHaveBeenCalledWith([{ role: 'admin', projectId: '', scopeId: '' }]);

    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    expect(onChange).toHaveBeenLastCalledWith([]);
  });
});
