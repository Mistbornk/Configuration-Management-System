import { useState } from 'react';
import { Card } from '../../../components/ui/Card.jsx';
import { LoginForm } from '../components/LoginForm.jsx';
import { RegisterForm } from '../components/RegisterForm.jsx';
import { useAuth } from '../hooks/useAuth.js';

const TABS = {
  LOGIN: 'login',
  REGISTER: 'register',
};

export function AuthPage() {
  const [activeTab, setActiveTab] = useState(TABS.LOGIN);
  const { login, register } = useAuth();

  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-3xl">
        <div className="mb-6 text-center space-y-2">
          <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Cloud Native Control Plane</p>
          <h1 className="text-2xl md:text-3xl font-bold text-slate-900">Sign in to continue</h1>
          <p className="text-sm text-slate-600">
            New accounts receive reader access. Ask an administrator for additional permissions.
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
          </div>

          {activeTab === TABS.LOGIN ? <LoginForm onSubmit={login} /> : <RegisterForm onSubmit={register} />}
        </Card>
      </div>
    </div>
  );
}
