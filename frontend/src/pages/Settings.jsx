import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { User, ShieldCheck, LogOut, Sun, Moon, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { fmtDate } from '../lib/format';
import { Tile, Modal, useToast } from '../components/ui';

const Settings = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [dark, setDark] = useState(() => document.documentElement.getAttribute('data-theme') === 'dark');
  const [confirm, setConfirm] = useState(false);

  const toggleTheme = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.setAttribute('data-theme', next ? 'dark' : 'light');
    localStorage.setItem('ss_theme', next ? 'dark' : 'light');
  };

  const signOutEverywhere = async () => {
    try {
      await api.post('/auth/logout-all');
      toast.success('Signed out of every device');
      navigate('/', { replace: true });
    } catch (e) { toast.error(e.message); }
    setConfirm(false);
  };

  const signOut = async () => { await logout(); navigate('/', { replace: true }); };

  return (
    <div>
      <div className="top"><div><div className="kicker">Account</div><h1>Settings</h1><p>Your profile and session controls.</p></div></div>
      <div className="grid-2" style={{ gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)' }}>
        <div className="card">
          <div className="card-head"><div><h3>Profile</h3><div className="sub">Signed in account</div></div></div>
          <div style={{ display: 'flex', gap: 14, alignItems: 'center', marginBottom: 16 }}>
            <Tile tone="amber" size={54}><User size={24} /></Tile>
            <div><b style={{ fontSize: 17, fontFamily: 'var(--display)' }}>{user?.name}</b><div style={{ color: 'var(--ink-2)', fontSize: 13 }}>{user?.email}</div></div>
          </div>
          <div className="b-row" style={{ marginTop: 0 }}><span>Member since</span><b>{user?.createdAt ? fmtDate(user.createdAt) : '—'}</b></div>
          <div className="b-row"><span>Role</span><b>{user?.role}</b></div>
        </div>

        <div className="card">
          <div className="card-head"><div><h3>Security &amp; appearance</h3><div className="sub">Sessions are protected by rotating httpOnly cookies</div></div></div>
          <button className="btn btn-ghost btn-block" onClick={toggleTheme} style={{ marginBottom: 10 }}>{dark ? <Sun size={16} /> : <Moon size={16} />}{dark ? 'Switch to light mode' : 'Switch to dark mode'}</button>
          <button className="btn btn-ghost btn-block" onClick={signOut} style={{ marginBottom: 10 }}><LogOut size={16} />Sign out</button>
          <button className="btn btn-ghost btn-block" onClick={() => setConfirm(true)} style={{ color: 'var(--coral)' }}><Trash2 size={16} />Sign out of all devices</button>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 14, color: 'var(--ink-2)', fontSize: 12 }}><ShieldCheck size={14} />Access tokens expire in 15 minutes and refresh silently.</div>
        </div>
      </div>

      {confirm && (
        <Modal title="Sign out everywhere?" onClose={() => setConfirm(false)}>
          <p style={{ margin: '0 0 16px', color: 'var(--ink-2)', fontSize: 13.5, lineHeight: 1.5 }}>This signs you out on every browser and device immediately. You will need to sign in again here too.</p>
          <div style={{ display: 'flex', gap: 10 }}>
            <button className="btn btn-ghost" style={{ flex: 1 }} onClick={() => setConfirm(false)}>Cancel</button>
            <button className="btn btn-danger" style={{ flex: 1 }} onClick={signOutEverywhere}>Sign out everywhere</button>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default Settings;
