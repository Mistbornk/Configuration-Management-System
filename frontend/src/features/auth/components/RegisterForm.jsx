import { useState } from 'react';
import { RoleSelectionForm } from './RoleSelectionForm.jsx';

function getErrorMessage(error) {
  if (error?.message) {
    return error.message;
  }

  return 'Registration failed. Please try again.';
}

function normalizeRoleSelections(roleSelections) {
  return roleSelections
    .filter((selection) => Boolean(selection.role))
    .map((selection) => {
      const projectId = selection.projectId.trim();
      const scopeId = selection.scopeId.trim();

      return {
        role: selection.role,
        projectId: projectId ? projectId : null,
        scopeId: scopeId ? scopeId : null,
      };
    });
}

function validateRoleSelections(roleSelections) {
  const dedupe = new Set();

  for (const selection of roleSelections) {
    const key = `${selection.role}:${selection.projectId ?? ''}:${selection.scopeId ?? ''}`;
    if (dedupe.has(key)) {
      return 'Duplicate role selections are not allowed.';
    }

    dedupe.add(key);
  }

  return '';
}

export function RegisterForm({ onSubmit }) {
  const [form, setForm] = useState({
    username: '',
    password: '',
    roleSelections: [],
  });
  const [error, setError] = useState('');
  const [roleError, setRoleError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleChange = (field) => (event) => {
    setForm((previous) => ({
      ...previous,
      [field]: event.target.value,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setRoleError('');

    if (!form.username.trim() || !form.password) {
      setError('Username and password are required.');
      return;
    }

    if (form.password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }

    const normalizedSelections = normalizeRoleSelections(form.roleSelections);
    const roleValidationMessage = validateRoleSelections(normalizedSelections);
    if (roleValidationMessage) {
      setRoleError(roleValidationMessage);
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmit({
        username: form.username.trim(),
        password: form.password,
        roleSelections: normalizedSelections,
      });
    } catch (submitError) {
      setError(getErrorMessage(submitError));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form className="space-y-4" onSubmit={handleSubmit}>
      <div className="grid grid-cols-1 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="register-username" className="text-sm font-medium text-slate-700">
            Username
          </label>
          <input
            id="register-username"
            type="text"
            value={form.username}
            onChange={handleChange('username')}
            placeholder="username"
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="register-password" className="text-sm font-medium text-slate-700">
          Password
        </label>
        <input
          id="register-password"
          type="password"
          value={form.password}
          onChange={handleChange('password')}
          placeholder="At least 8 characters"
          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
        />
      </div>

      <RoleSelectionForm
        value={form.roleSelections}
        onChange={(nextSelections) => setForm((previous) => ({ ...previous, roleSelections: nextSelections }))}
        errorMessage={roleError}
      />

      <p className="text-xs text-slate-500">
        Project/Scope are optional. Leaving both blank means this role applies to all projects.
      </p>

      {error ? <p className="text-sm text-red-600">{error}</p> : null}

      <button
        type="submit"
        disabled={isSubmitting}
        className="w-full rounded-md bg-indigo-600 text-white py-2 text-sm font-semibold hover:bg-indigo-700 disabled:opacity-60"
      >
        {isSubmitting ? 'Creating account...' : 'Create Account'}
      </button>
    </form>
  );
}
