import { useState } from 'react';

function getErrorMessage(error) {
  if (error?.message) {
    return error.message;
  }

  return 'Registration failed. Please try again.';
}

export function RegisterForm({ onSubmit }) {
  const [form, setForm] = useState({
    username: '',
    password: '',
    roleSelections: [],
  });
  const [error, setError] = useState('');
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

    if (!form.username.trim() || !form.password) {
      setError('Username and password are required.');
      return;
    }

    if (form.password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmit({
        username: form.username.trim(),
        password: form.password,
        roleSelections: [],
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

      <p className="text-xs text-slate-500">New accounts receive reader access. Roles are managed by an administrator.</p>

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
