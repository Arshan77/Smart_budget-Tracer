import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ShieldCheck, Users, Receipt, Bot, LogOut, Search, Download, Megaphone, KeyRound,
  Ban, Check, Trash2, Eye, RefreshCw, AlertTriangle, X, FileText,
} from 'lucide-react';
import { api } from '../lib/api';
import { useAdminAuth } from '../context/AdminAuthContext';
import { fmtDate, initials } from '../lib/format';
import { Tile, useToast } from '../components/ui';

const AdminDashboard = () => {
  const navigate = useNavigate();
  const { admin, logout } = useAdminAuth();
  const toast = useToast();
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState({ users: [], total: 0, page: 1, pages: 1 });
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modal, setModal] = useState(null); // { type, user, ... }
  const [actionBusy, setActionBusy] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const [auditLogs, setAuditLogs] = useState(null);
  const [showAudit, setShowAudit] = useState(false);

  const loadStats = useCallback(async () => {
    try { const s = await api.get('/admin/stats'); setStats(s); setAnnouncement(s.announcement || ''); }
    catch (e) { setError(e.message); }
  }, []);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ page: String(page), pageSize: '8' });
      if (debounced) qs.set('q', debounced);
      if (statusFilter !== 'all') qs.set('status', statusFilter);
      setUsers(await api.get(`/admin/users?${qs}`));
      setError('');
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }, [page, debounced, statusFilter]);

  useEffect(() => { loadStats(); }, [loadStats]);
  useEffect(() => { loadUsers(); }, [loadUsers]);
  useEffect(() => { const t = setTimeout(() => { setDebounced(query); setPage(1); }, 300); return () => clearTimeout(t); }, [query]);

  const runAction = async (fn, successMsg) => {
    setActionBusy(true);
    try { const r = await fn(); if (successMsg) toast.success(successMsg); return r; }
    catch (e) { toast.error(e.message); return null; }
    finally { setActionBusy(false); }
  };

  const toggleStatus = async (u) => {
    const next = u.status === 'ACTIVE' ? 'DISABLED' : 'ACTIVE';
    const r = await runAction(() => api.patch(`/admin/users/${u.id}/status`, { status: next }), next === 'DISABLED' ? `${u.name} disabled and signed out everywhere` : `${u.name} re-enabled`);
    if (r) { setUsers((p) => ({ ...p, users: p.users.map((x) => (x.id === u.id ? { ...x, status: r.user.status } : x)) })); loadStats(); }
  };

  const resetPassword = async (u) => {
    const r = await runAction(() => api.post(`/admin/users/${u.id}/reset-password`), 'Temporary password generated');
    if (r) setModal({ type: 'temp', user: u, password: r.temporaryPassword });
  };

  const deleteUser = async (u) => {
    const r = await runAction(() => api.del(`/admin/users/${u.id}`), `${u.name} deleted`);
    if (r) { setModal(null); loadUsers(); loadStats(); }
  };

  const postAnnouncement = async (e) => {
    e.preventDefault();
    if (!announcement.trim()) return toast.error('Write a message first');
    const r = await runAction(() => api.post('/admin/announcements', { message: announcement.trim() }), 'Announcement published');
    if (r) { loadStats(); setModal(null); }
  };

  const exportCsv = async () => {
    const all = await runAction(() => api.get('/admin/users?page=1&pageSize=50' + (debounced ? `&q=${encodeURIComponent(debounced)}` : '') + (statusFilter !== 'all' ? `&status=${statusFilter}` : '')), null);
    if (!all) return;
    const rows = [['Name', 'Email', 'Role', 'Status', 'Transactions', 'Joined', 'Last login'],
      ...all.users.map((u) => [`"${u.name.replace(/"/g, '""')}"`, u.email, u.role, u.status, u._count?.transactions ?? 0, new Date(u.createdAt).toISOString().slice(0, 10), u.lastLoginAt ? new Date(u.lastLoginAt).toISOString().slice(0, 10) : ''])];
    const blob = new Blob([rows.map((r) => r.join(',')).join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = `smartsaver-users-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
    URL.revokeObjectURL(url);
    toast.success('CSV downloaded');
  };

  const toggleAudit = async () => {
    if (showAudit) return setShowAudit(false);
    const r = await runAction(() => api.get('/admin/audit'), null);
    if (r) { setAuditLogs(r.logs); setShowAudit(true); }
  };

  const handleLogout = async () => { await logout(); navigate('/admin', { replace: true }); };

  const maxWeek = Math.max(1, ...(stats?.weeks || []).map((w) => w.count));

  return (
    <div className="admin">
      <div className="admin-top">
        <div className="l">
          <Tile><ShieldCheck size={24} /></Tile>
          <div><h1>Admin Console</h1><p>signed in as <b>{admin?.email}</b> · role ADMIN</p></div>
        </div>
        <div className="top-actions">
          <button className="btn btn-ghost btn-sm" onClick={exportCsv}><Download size={14} />Export CSV</button>
          <button className="btn btn-ghost btn-sm" onClick={toggleAudit}><FileText size={14} />Audit log</button>
          <button className="btn btn-amber btn-sm" onClick={() => setModal({ type: 'announce' })}><Megaphone size={14} />Announcement</button>
          <button className="btn btn-ghost btn-sm" onClick={handleLogout}><LogOut size={14} />Log out</button>
        </div>
      </div>

      <div className="admin-wrap">
        {error && <div className="alert alert-error" role="alert" style={{ marginBottom: 14 }}>{error}</div>}

        <div className="admin-stats">
          <div className="card"><div className="lbl">Total users <Users size={15} style={{ color: '#9DBBAA' }} /></div><div className="val">{stats ? stats.totalUsers.toLocaleString('en-IN') : '—'}</div><div className="d" style={{ color: '#A8DB9C' }}>{stats ? `${stats.activeUsers} active · ${stats.admins} admin` : ''}</div></div>
          <div className="card"><div className="lbl">Disabled accounts <Ban size={15} style={{ color: '#9DBBAA' }} /></div><div className="val">{stats ? stats.disabledUsers.toLocaleString('en-IN') : '—'}</div><div className="d" style={{ color: '#9DBBAA' }}>{stats ? `${stats.activeSessions} live sessions` : ''}</div></div>
          <div className="card"><div className="lbl">Transactions logged <Receipt size={15} style={{ color: '#9DBBAA' }} /></div><div className="val">{stats ? stats.txCount.toLocaleString('en-IN') : '—'}</div><div className="d" style={{ color: '#A8DB9C' }}>{stats ? `${stats.goalCount} savings goals` : ''}</div></div>
          <div className="card"><div className="lbl">AI assistant <Bot size={15} style={{ color: '#9DBBAA' }} /></div><div className="val">{stats ? (stats.aiConfigured ? 'Live' : 'Off') : '—'}</div><div className="d" style={{ color: stats?.aiConfigured ? '#A8DB9C' : '#F3BE85' }}>{stats?.aiConfigured ? 'Server key configured' : 'GEMINI_API_KEY missing'}</div></div>
        </div>

        <div className="admin-grid">
          <div className="card">
            <div className="card-head"><div><h3>New signups</h3><div className="sub">Last 8 weeks</div></div></div>
            <svg viewBox="0 0 560 170" style={{ width: '100%', height: 'auto', display: 'block' }} role="img" aria-label="Signups per week bar chart">
              {(stats?.weeks || []).map((w, i) => {
                const h = Math.max(4, Math.round((w.count / maxWeek) * 118));
                return <rect key={i} x={20 + i * 67} y={140 - h} width="30" height={h} rx="7" fill={i === (stats.weeks.length - 1) ? '#D98327' : 'rgba(236,232,175,.16)'} />;
              })}
              {(stats?.weeks || []).map((w, i) => (
                <g key={i} fill="#9DBBAA" fontSize="10" fontFamily="JetBrains Mono, monospace">
                  <text x={20 + i * 67} y="160">{w.start}</text>
                  {w.count > 0 && <text x={26 + i * 67} y={132 - Math.round((w.count / maxWeek) * 118)} fill={i === stats.weeks.length - 1 ? '#F3BE85' : '#EDF2E8'} fontWeight="700">{w.count}</text>}
                </g>
              ))}
            </svg>
          </div>
          <div className="card">
            <div className="card-head"><div><h3>System health</h3><div className="sub">Live status</div></div><span className="pill pill-green"><Check size={14} />All good</span></div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
              <div><div className="b-row" style={{ margin: '0 0 7px' }}><span>Server uptime</span><b>{stats ? `${Math.floor(stats.uptimeSeconds / 3600)}h ${Math.floor((stats.uptimeSeconds % 3600) / 60)}m` : '—'}</b></div><div className="bar"><i style={{ width: '100%', background: '#4A943E' }} /></div></div>
              <div><div className="b-row" style={{ margin: '0 0 7px' }}><span>Active sessions</span><b>{stats?.activeSessions ?? '—'}</b></div><div className="bar"><i style={{ width: `${Math.min(100, (stats?.activeSessions || 0) * 4)}%`, background: '#4A943E' }} /></div></div>
              <div><div className="b-row" style={{ margin: '0 0 7px' }}><span>Users disabled</span><b>{stats?.disabledUsers ?? 0}</b></div><div className="bar"><i style={{ width: `${stats && stats.totalUsers ? Math.min(100, (stats.disabledUsers / stats.totalUsers) * 100) : 0}%`, background: '#C94F3D' }} /></div></div>
              <div><div className="b-row" style={{ margin: '0 0 7px' }}><span>Role-protected routes</span><b>Enforced server-side</b></div><div className="bar"><i style={{ width: '100%', background: '#9DBBAA' }} /></div></div>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-head" style={{ alignItems: 'center', flexWrap: 'wrap' }}>
            <div><h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Users size={16} style={{ color: 'var(--amber)' }} />User management</h3><div className="sub">Search, inspect, disable or remove accounts</div></div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <div className="input-wrap" style={{ width: 220 }}><Search size={17} /><input className="input" placeholder="Search name or email..." value={query} onChange={(e) => setQuery(e.target.value)} style={{ paddingTop: 8, paddingBottom: 8 }} aria-label="Search users" /></div>
              <div className="seg">{[['all', 'All'], ['ACTIVE', 'Active'], ['DISABLED', 'Disabled']].map(([k, l]) => <button key={k} className={statusFilter === k ? 'on' : ''} onClick={() => { setStatusFilter(k); setPage(1); }}>{l}</button>)}</div>
            </div>
          </div>

          {showAudit && auditLogs && (
            <div style={{ marginBottom: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <b style={{ fontFamily: 'var(--mono)', fontSize: 11, textTransform: 'uppercase', letterSpacing: '.1em', color: '#9DBBAA' }}>Recent admin actions</b>
                <button className="ic-btn" onClick={() => setShowAudit(false)} aria-label="Close audit log"><X size={16} /></button>
              </div>
              <div style={{ maxHeight: 220, overflow: 'auto', border: '1px solid rgba(236,232,175,.12)', borderRadius: 14, padding: '4px 12px' }}>
                {auditLogs.length === 0 ? <p style={{ color: '#9DBBAA', fontSize: 12.5 }}>No admin actions recorded yet.</p> : auditLogs.map((l) => (
                  <div key={l.id} style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '8px 0', borderBottom: '1px dashed rgba(236,232,175,.1)', fontSize: 12 }}>
                    <span className="pill pill-amber" style={{ fontSize: 9.5, fontFamily: 'var(--mono)' }}>{l.action}</span>
                    <span style={{ color: '#EDF2E8', fontWeight: 600 }}>{l.detail}</span>
                    <span style={{ marginLeft: 'auto', color: '#9DBBAA', fontFamily: 'var(--mono)', fontSize: 11 }}>{fmtDate(l.createdAt)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="table-scroll">
            <table>
              <thead><tr><th>User</th><th>Joined</th><th>Transactions</th><th>Status</th><th style={{ textAlign: 'right' }}>Actions</th></tr></thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan="5" style={{ textAlign: 'center', padding: 28, color: '#9DBBAA' }}>Loading users…</td></tr>
                ) : users.users.length === 0 ? (
                  <tr><td colSpan="5" style={{ textAlign: 'center', padding: 28, color: '#9DBBAA' }}>No users match your search.</td></tr>
                ) : users.users.map((u) => (
                  <tr key={u.id}>
                    <td><div className="u"><span className={`avatar ${u.role === 'ADMIN' ? 'a' : u.status === 'DISABLED' ? 'c' : ''}`}>{initials(u.name)}</span><div><b>{u.name}</b><small>{u.email}{u.role === 'ADMIN' ? ' · admin' : ''}</small></div></div></td>
                    <td style={{ fontFamily: 'var(--mono)', fontSize: 12 }}>{fmtDate(u.createdAt)}</td>
                    <td style={{ fontFamily: 'var(--mono)' }}>{u._count?.transactions ?? 0}</td>
                    <td><span className={`pill ${u.status === 'ACTIVE' ? 'pill-green' : 'pill-red'}`}>{u.status === 'ACTIVE' ? 'Active' : 'Disabled'}</span></td>
                    <td>
                      <div className="row-actions">
                        <button className="ic-btn" title="Inspect" aria-label={`Inspect ${u.name}`} onClick={() => setModal({ type: 'view', user: u })}><Eye size={15} /></button>
                        <button className="ic-btn" title="Reset password" aria-label={`Reset password for ${u.name}`} onClick={() => setModal({ type: 'reset', user: u })}><KeyRound size={15} /></button>
                        {u.role !== 'ADMIN' && u.id !== admin?.id && (
                          <>
                            <button className="ic-btn" title={u.status === 'ACTIVE' ? 'Disable' : 'Enable'} aria-label={u.status === 'ACTIVE' ? `Disable ${u.name}` : `Enable ${u.name}`} onClick={() => setModal({ type: 'status', user: u })}>{u.status === 'ACTIVE' ? <Ban size={15} /> : <Check size={15} />}</button>
                            <button className="ic-btn" title="Delete" aria-label={`Delete ${u.name}`} onClick={() => setModal({ type: 'delete', user: u })}><Trash2 size={15} /></button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="pager">
            <span>Showing {users.total === 0 ? 0 : (users.page - 1) * users.pageSize + 1}–{Math.min(users.total, users.page * users.pageSize)} of {users.total} users</span>
            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <button className="btn btn-ghost btn-sm" disabled={users.page <= 1} onClick={() => setPage((p) => p - 1)}>Prev</button>
              {Array.from({ length: Math.min(users.pages, 5) }, (_, i) => {
                const start = Math.max(1, Math.min(users.page - 2, users.pages - 4));
                const n = start + i;
                if (n > users.pages) return null;
                return <button key={n} className={`btn btn-sm ${n === users.page ? 'btn-amber' : 'btn-ghost'}`} onClick={() => setPage(n)}>{n}</button>;
              })}
              <button className="btn btn-ghost btn-sm" disabled={users.page >= users.pages} onClick={() => setPage((p) => p + 1)}>Next</button>
              <button className="ic-btn" onClick={() => { loadUsers(); loadStats(); }} aria-label="Refresh"><RefreshCw size={15} /></button>
            </div>
          </div>
        </div>
      </div>

      {/* ---- modals ---- */}
      {modal && (
        <div className="admin-modal-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) setModal(null); }}>
          <div className="card admin-modal" role="dialog" aria-modal="true">
            {modal.type === 'view' && (
              <>
                <div className="card-head"><h3>Account details</h3><button className="ic-btn" onClick={() => setModal(null)} aria-label="Close"><X size={18} /></button></div>
                <div className="u" style={{ marginBottom: 14 }}><span className={`avatar ${modal.user.role === 'ADMIN' ? 'a' : ''}`}>{initials(modal.user.name)}</span><div><b>{modal.user.name}</b><small>{modal.user.email}</small></div></div>
                <div className="b-row"><span>User ID</span><b style={{ fontSize: 10.5 }}>{modal.user.id}</b></div>
                <div className="b-row"><span>Role</span><b>{modal.user.role}</b></div>
                <div className="b-row"><span>Status</span><b>{modal.user.status}</b></div>
                <div className="b-row"><span>Joined</span><b>{fmtDate(modal.user.createdAt)}</b></div>
                <div className="b-row"><span>Last login</span><b>{modal.user.lastLoginAt ? fmtDate(modal.user.lastLoginAt) : 'Never'}</b></div>
                <div className="b-row"><span>Transactions</span><b>{modal.user._count?.transactions ?? 0}</b></div>
                <div className="b-row"><span>Savings goals</span><b>{modal.user._count?.savingsGoals ?? 0}</b></div>
                <div className="b-row"><span>Budgets</span><b>{modal.user._count?.budgets ?? 0}</b></div>
              </>
            )}
            {modal.type === 'reset' && (
              <>
                <div className="card-head"><h3>Reset password</h3><button className="ic-btn" onClick={() => setModal(null)} aria-label="Close"><X size={18} /></button></div>
                <div style={{ display: 'flex', gap: 12, marginBottom: 16 }}><Tile style={{ background: 'var(--amber)', color: '#0A2A22', border: 0 }}><AlertTriangle size={20} /></Tile>
                  <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.5, color: '#C9DCCF' }}>Generate a temporary password for <b style={{ color: '#fff' }}>{modal.user.name}</b>? All their sessions will be signed out immediately.</p></div>
                <div style={{ display: 'flex', gap: 10 }}>
                  <button className="btn btn-ghost" style={{ flex: 1 }} onClick={() => setModal(null)}>Cancel</button>
                  <button className="btn btn-amber" style={{ flex: 1 }} disabled={actionBusy} onClick={() => resetPassword(modal.user)}>{actionBusy ? 'Working…' : 'Generate password'}</button>
                </div>
              </>
            )}
            {modal.type === 'temp' && (
              <>
                <div className="card-head"><h3>Temporary password</h3><button className="ic-btn" onClick={() => setModal(null)} aria-label="Close"><X size={18} /></button></div>
                <p style={{ margin: '0 0 12px', color: '#C9DCCF', fontSize: 13 }}>Share this with <b>{modal.user.name}</b> ({modal.user.email}) over a secure channel. It is shown once.</p>
                <div style={{ background: 'rgba(0,0,0,.3)', border: '1px dashed rgba(236,232,175,.3)', borderRadius: 14, padding: '14px 16px', fontFamily: 'var(--mono)', fontSize: 16, fontWeight: 700, color: 'var(--cream)', textAlign: 'center', letterSpacing: '.04em', userSelect: 'all' }}>{modal.password}</div>
                <button className="btn btn-amber btn-block" style={{ marginTop: 14 }} onClick={() => { navigator.clipboard?.writeText(modal.password).then(() => toast.success('Copied to clipboard')).catch(() => {}); }}>Copy password</button>
              </>
            )}
            {modal.type === 'status' && (
              <>
                <div className="card-head"><h3>{modal.user.status === 'ACTIVE' ? 'Disable account' : 'Enable account'}</h3><button className="ic-btn" onClick={() => setModal(null)} aria-label="Close"><X size={18} /></button></div>
                <p style={{ margin: '0 0 16px', fontSize: 13.5, lineHeight: 1.5, color: '#C9DCCF' }}>{modal.user.status === 'ACTIVE' ? <>Disable <b style={{ color: '#fff' }}>{modal.user.name}</b>? They will be signed out everywhere and cannot sign in until re-enabled.</> : <>Re-enable <b style={{ color: '#fff' }}>{modal.user.name}</b>? They will be able to sign in again with their existing password.</>}</p>
                <div style={{ display: 'flex', gap: 10 }}>
                  <button className="btn btn-ghost" style={{ flex: 1 }} onClick={() => setModal(null)}>Cancel</button>
                  <button className={`btn ${modal.user.status === 'ACTIVE' ? 'btn-danger' : 'btn-amber'}`} style={{ flex: 1 }} disabled={actionBusy} onClick={async () => { await toggleStatus(modal.user); setModal(null); }}>{actionBusy ? 'Working…' : modal.user.status === 'ACTIVE' ? 'Disable account' : 'Enable account'}</button>
                </div>
              </>
            )}
            {modal.type === 'delete' && (
              <>
                <div className="card-head"><h3>Delete account permanently?</h3><button className="ic-btn" onClick={() => setModal(null)} aria-label="Close"><X size={18} /></button></div>
                <div style={{ display: 'flex', gap: 12, marginBottom: 16 }}><Tile style={{ background: 'var(--coral)', color: '#fff', border: 0 }}><Trash2 size={20} /></Tile>
                  <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.5, color: '#C9DCCF' }}>This permanently deletes <b style={{ color: '#fff' }}>{modal.user.name}</b> ({modal.user.email}) along with every transaction, budget, goal and chat. This cannot be undone.</p></div>
                <div style={{ display: 'flex', gap: 10 }}>
                  <button className="btn btn-ghost" style={{ flex: 1 }} onClick={() => setModal(null)}>Cancel</button>
                  <button className="btn btn-danger" style={{ flex: 1 }} disabled={actionBusy} onClick={() => deleteUser(modal.user)}>{actionBusy ? 'Deleting…' : 'Delete forever'}</button>
                </div>
              </>
            )}
            {modal.type === 'announce' && (
              <form onSubmit={postAnnouncement}>
                <div className="card-head"><h3>Broadcast announcement</h3><button type="button" className="ic-btn" onClick={() => setModal(null)} aria-label="Close"><X size={18} /></button></div>
                <p style={{ margin: '0 0 12px', fontSize: 13, color: '#C9DCCF' }}>Shown as a banner to all users on their dashboard. Publishing replaces any previous announcement.</p>
                <textarea className="input" rows={3} maxLength={240} value={announcement} onChange={(e) => setAnnouncement(e.target.value)} placeholder="e.g. Scheduled maintenance Sunday 2–3 AM IST" style={{ resize: 'vertical', width: '100%' }} />
                <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
                  <button type="button" className="btn btn-ghost" style={{ flex: 1 }} onClick={() => setModal(null)}>Cancel</button>
                  <button type="submit" className="btn btn-amber" style={{ flex: 1 }} disabled={actionBusy}>{actionBusy ? 'Publishing…' : 'Publish'}</button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminDashboard;
