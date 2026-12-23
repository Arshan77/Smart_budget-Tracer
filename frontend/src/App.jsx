import { BrowserRouter, Routes, Route, Navigate, Outlet, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AdminAuthProvider, useAdminAuth } from './context/AdminAuthContext';
import { ToastProvider } from './components/ui';
import Layout from './components/Layout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Transactions from './pages/Transactions';
import Budgets from './pages/Budgets';
import Savings from './pages/Savings';
import ChatPage from './pages/ChatPage';
import Settings from './pages/Settings';
import AdminLogin from './pages/AdminLogin';
import AdminDashboard from './pages/AdminDashboard';

const Blocker = ({ text }) => <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', color: 'var(--ink-2)', fontFamily: 'var(--mono)', fontSize: 12 }}>{text}</div>;

function RequireUser() {
  const { user, booted } = useAuth();
  const loc = useLocation();
  if (!booted) return <Blocker text="Checking session…" />;
  if (!user) return <Navigate to="/" replace state={{ from: loc.pathname }} />;
  return <Outlet />;
}

function RequireAdmin() {
  const { admin, booted } = useAdminAuth();
  if (!booted) return <Blocker text="Verifying admin session…" />;
  if (!admin) return <Navigate to="/admin" replace />;
  return <Outlet />;
}

function PublicOnly() {
  const { user, booted } = useAuth();
  if (!booted) return <Blocker text="Loading…" />;
  if (user) return <Navigate to={user.role === 'ADMIN' ? '/admin/dashboard' : '/dashboard'} replace />;
  return <Outlet />;
}

export default function App() {
  return (
    <ToastProvider>
      <BrowserRouter>
        <AuthProvider>
          <AdminAuthProvider>
            <Routes>
              <Route element={<PublicOnly />}>
                <Route path="/" element={<Login />} />
              </Route>
              <Route path="/admin" element={<AdminLogin />} />
              <Route element={<RequireAdmin />}>
                <Route path="/admin/dashboard" element={<AdminDashboard />} />
              </Route>
              <Route element={<RequireUser />}>
                <Route element={<Layout />}>
                  <Route path="/dashboard" element={<Dashboard />} />
                  <Route path="/transactions" element={<Transactions />} />
                  <Route path="/budgets" element={<Budgets />} />
                  <Route path="/savings" element={<Savings />} />
                  <Route path="/chat" element={<ChatPage />} />
                  <Route path="/settings" element={<Settings />} />
                </Route>
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </AdminAuthProvider>
        </AuthProvider>
      </BrowserRouter>
    </ToastProvider>
  );
}
