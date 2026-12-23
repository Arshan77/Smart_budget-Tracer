import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api, setAccessToken, setRefreshHandler, setOnAuthLost } from '../lib/api';
import { refreshSession } from '../lib/session';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [booted, setBooted] = useState(false);

  const logoutLocal = useCallback(() => {
    setAccessToken(null);
    setUser(null);
  }, []);

  const applySession = useCallback((data) => {
    setAccessToken(data.token);
    setUser(data.user);
  }, []);

  // Refresh tokens rotate on every use, so concurrent refresh calls (StrictMode double
  // mount, parallel 401s, admin + user providers) share ONE request via lib/session.js.
  useEffect(() => {
    let cancelled = false;
    setRefreshHandler(async () => {
      const data = await refreshSession();
      if (!data || cancelled) return null;
      applySession(data);
      return data;
    });
    setOnAuthLost(logoutLocal);

    (async () => {
      const data = await refreshSession().catch(() => null);
      if (data && !cancelled) applySession(data);
      if (!cancelled) setBooted(true);
    })();
    return () => { cancelled = true; };
  }, [applySession, logoutLocal]);

  const login = useCallback(async (email, password, remember = true) => {
    try {
      const data = await api.post('/auth/login', { email, password, remember }, { auth: false });
      applySession(data);
      return { success: true, user: data.user };
    } catch (e) {
      return { success: false, error: e.message };
    }
  }, [applySession]);

  const register = useCallback(async (name, email, password) => {
    try {
      const data = await api.post('/auth/register', { name, email, password }, { auth: false });
      applySession(data);
      return { success: true, user: data.user };
    } catch (e) {
      return { success: false, error: e.message };
    }
  }, [applySession]);

  const logout = useCallback(async () => {
    try { await api.post('/auth/logout', undefined, { auth: false }); } catch { /* ignore */ }
    logoutLocal();
  }, [logoutLocal]);

  return (
    <AuthContext.Provider value={{ user, booted, login, register, logout, setUser }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
};
