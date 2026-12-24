import UI from './PrototypeUI.jsx';
import { AuthProvider } from './features/auth/context/AuthProvider.jsx';
import { useAuth } from './features/auth/hooks/useAuth.js';
import { AuthPage } from './features/auth/pages/AuthPage.jsx';

function AppContent() {
  const { isLoading, isAuthenticated, token } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center text-slate-700">
        Restoring session...
      </div>
    );
  }

  if (!isAuthenticated) {
    return <AuthPage />;
  }

  return <UI key={token} />;
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}
