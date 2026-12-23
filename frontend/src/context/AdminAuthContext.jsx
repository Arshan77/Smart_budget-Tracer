// Admin session shares the same httpOnly refresh cookie as the user session.
// The server's /api/auth/admin/login refuses non-admin accounts; every
// /api/admin/* route re-checks role === ADMIN from the database.
import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api, setAdminToken } from '../lib/api';
import { refreshSession, API_BASE } from '../lib/session';

const AdminAuthContext = createContext(null);
const BASE = API_BASE;

export const AdminAuthProvider = ({ children }) => {
  const [admin, setAdmin] = useState(null);
  const [booted, setBooted] = useState(false);

  useEffect(() => {
    let cancelled = false;
    refreshSession().then((data) => {
      if (cancelled) return;
      if (data?.user?.role === 'ADMIN') {
        setAdminToken(data.token);
        setAdmin(data.user);
      }
      setBooted(true);
    });
    return () => { cancelled = true; };
  }, []);

  const login = useCallback(async (email, password) => {
    try {
      const res = await fetch(BASE + '/auth/admin/login', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, remember: true }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return { success: false, error: data.error || 'Invalid admin credentials' };
      setAdminToken(data.token);
      setAdmin(data.user);
      return { success: true };
    } catch {
      return { success: false, error: 'Could not reach the server' };
    }
  }, []);

  const logout = useCallback(async () => {
    try { await api.post('/auth/logout', undefined, { auth: false }); } catch { /* ignore */ }
    setAdminToken(null);
    setAdmin(null);
  }, []);

  return (
    <AdminAuthContext.Provider value={{ admin, booted, login, logout, setAdmin }}>
      {children}
    </AdminAuthContext.Provider>
  );
};

export const useAdminAuth = () => {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) throw new Error('useAdminAuth must be used inside AdminAuthProvider');
  return ctx;
};
