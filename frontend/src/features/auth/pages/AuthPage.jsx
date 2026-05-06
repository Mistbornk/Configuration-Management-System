import { useState } from 'react';
import { Card } from '../../../components/ui/Card.jsx';
import { LoginForm } from '../components/LoginForm.jsx';
import { RegisterForm } from '../components/RegisterForm.jsx';
import { useAuth } from '../hooks/useAuth.js';

const TABS = {
  LOGIN: 'login',
  REGISTER: 'register',
};

const ADMIN_TEST_CREDENTIALS = {
  username: 'admin',
  password: 'admin',
};

const ADMIN_TEST_REGISTER_REQUEST = {
  ...ADMIN_TEST_CREDENTIALS,
  roleSelections: [
    {
      role: 'admin',
      projectId: null,
      scopeId: null,
    },
  ],
};

function getErrorMessage(error) {
  if (error?.message) {
    return error.message;
  }

  return 'Admin_Test failed. Please try again.';
}

export function AuthPage() {
  const [activeTab, setActiveTab] = useState(TABS.LOGIN);
  const [isAdminSubmitting, setIsAdminSubmitting] = useState(false);
  const [adminError, setAdminError] = useState('');
  const { login, register } = useAuth();

  const handleAdminTest = async () => {
    setAdminError('');
    setActiveTab(TABS.LOGIN);
    setIsAdminSubmitting(true);

    try {
      await login(ADMIN_TEST_CREDENTIALS);
    } catch {
      try {
        await register(ADMIN_TEST_REGISTER_REQUEST);
      } catch (registerError) {
        if (registerError?.status === 409) {
          await login(ADMIN_TEST_CREDENTIALS);
        } else {
          throw registerError;
        }
      }
    } finally {
      setIsAdminSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-3xl">
        <div className="mb-6 text-center space-y-2">
          <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Cloud Native Control Plane</p>
          <h1 className="text-2xl md:text-3xl font-bold text-slate-900">Sign in to continue</h1>
          <p className="text-sm text-slate-600">
            Register with username/password and optional role bindings, or sign in with username/password.
          </p>
        </div>

        <Card className="p-6 md:p-8">
          <div className="mb-6 flex items-center justify-between gap-3">
            <div className="inline-flex rounded-md border border-slate-300 overflow-hidden">
              <button
                type="button"
                onClick={() => setActiveTab(TABS.LOGIN)}
                className={`px-4 py-2 text-sm font-semibold ${
                  activeTab === TABS.LOGIN
                    ? 'bg-indigo-600 text-white'
                    : 'bg-white text-slate-700 hover:bg-slate-100'
                }`}
              >
                Login
              </button>
              <button
                type="button"
                onClick={() => setActiveTab(TABS.REGISTER)}
                className={`px-4 py-2 text-sm font-semibold ${
                  activeTab === TABS.REGISTER
                    ? 'bg-indigo-600 text-white'
                    : 'bg-white text-slate-700 hover:bg-slate-100'
                }`}
              >
                Register
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                handleAdminTest().catch((error) => setAdminError(getErrorMessage(error)));
              }}
              disabled={isAdminSubmitting}
              className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {isAdminSubmitting ? 'Admin_Test...' : 'Admin_Test'}
            </button>
          </div>
          {adminError ? <p className="mb-4 text-sm text-red-600">{adminError}</p> : null}

          {activeTab === TABS.LOGIN ? <LoginForm onSubmit={login} /> : <RegisterForm onSubmit={register} />}
        </Card>
      </div>
    </div>
  );
}
