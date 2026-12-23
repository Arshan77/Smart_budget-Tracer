import { useState } from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { LayoutDashboard, Receipt, PieChart, PiggyBank, Bot, Settings, LogOut, Leaf, Menu, X, Sun, Moon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { initials } from '../lib/format';

const Layout = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [dark, setDark] = useState(() => document.documentElement.getAttribute('data-theme') === 'dark');
  const toggleTheme = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.setAttribute('data-theme', next ? 'dark' : 'light');
    localStorage.setItem('ss_theme', next ? 'dark' : 'light');
  };

  const handleLogout = async () => {
    await logout();
    navigate('/', { replace: true });
  };

  return (
    <div className="app">
      {open && <div className="side-scrim" onClick={() => setOpen(false)} />}
      <aside className={`side ${open ? 'open' : ''}`} aria-label="Main navigation">
        <div className="logo"><i><Leaf size={20} /></i>SmartSaver</div>
        <div className="sec">Ledger</div>
        <NavLink to="/dashboard" className={({ isActive }) => `nav ${isActive ? 'on' : ''}`} onClick={() => setOpen(false)}><LayoutDashboard size={20} />Dashboard</NavLink>
        <NavLink to="/transactions" className={({ isActive }) => `nav ${isActive ? 'on' : ''}`} onClick={() => setOpen(false)}><Receipt size={20} />Transactions</NavLink>
        <NavLink to="/budgets" className={({ isActive }) => `nav ${isActive ? 'on' : ''}`} onClick={() => setOpen(false)}><PieChart size={20} />Budgets</NavLink>
        <NavLink to="/savings" className={({ isActive }) => `nav ${isActive ? 'on' : ''}`} onClick={() => setOpen(false)}><PiggyBank size={20} />Savings Goals</NavLink>
        <NavLink to="/chat" className={({ isActive }) => `nav ${isActive ? 'on' : ''}`} onClick={() => setOpen(false)}><Bot size={20} />AI Assistant</NavLink>
        <div className="spacer" />
        <NavLink to="/settings" className={({ isActive }) => `nav ${isActive ? 'on' : ''}`} onClick={() => setOpen(false)}><Settings size={20} />Settings</NavLink>
        <button className="nav" onClick={handleLogout}><LogOut size={20} />Log out</button>
        <div className="user-chip">
          <div className="avatar">{initials(user?.name)}</div>
          <div style={{ minWidth: 0 }}><b>{user?.name}</b><small style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{user?.email}</small></div>
        </div>
      </aside>
      <main className="main" style={{ position: 'relative' }}>
        <div style={{ position: 'fixed', top: 14, left: 14, zIndex: 95, display: 'flex', gap: 8 }} className="mob-bar">
          <button className="icon-btn mob-btn" style={{ background: 'var(--forest)', color: '#fff', borderColor: 'transparent' }} onClick={() => setOpen(true)} aria-label="Open menu">
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
          <button className="icon-btn mob-btn" onClick={toggleTheme} aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'} style={{ background: 'var(--surface)' }}>{dark ? <Sun size={20} /> : <Moon size={20} />}</button>
        </div>
        <button className="icon-btn theme-toggle" onClick={toggleTheme} aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'} title={dark ? 'Light mode' : 'Dark mode'} style={{ position: 'fixed', top: 16, right: 18, zIndex: 95 }}>{dark ? <Sun size={18} /> : <Moon size={18} />}</button>
        <Outlet />
      </main>
    </div>
  );
};

export default Layout;
