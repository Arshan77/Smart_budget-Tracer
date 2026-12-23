import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ShieldCheck, Mail, Lock, ArrowRight, Leaf } from 'lucide-react';
import { useAdminAuth } from '../context/AdminAuthContext';
import { Tile } from '../components/ui';

const AdminLogin = () => {
  const navigate = useNavigate();
  const { admin, login } = useAdminAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (admin) navigate('/admin/dashboard', { replace: true }); }, [admin, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(''); setBusy(true);
    const res = await login(email, password);
    setBusy(false);
    if (!res.success) return setError(res.error);
    navigate('/admin/dashboard', { replace: true });
  };

  return (
    <div className="admin-login">
      <div className="card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 22 }}>
          <Tile style={{ background: 'var(--amber)', color: '#0A2A22', border: 0, transform: 'rotate(-4deg)', boxShadow: '0 3px 0 var(--amber-600)', width: 46, height: 46, borderRadius: 15 }}><ShieldCheck size={24} /></Tile>
          <div>
            <h1 style={{ fontFamily: 'var(--display)', fontSize: 24, margin: 0, letterSpacing: '-.03em' }}>Admin Console</h1>
            <div className="sub" style={{ fontFamily: 'var(--mono)', fontSize: 10, color: '#7FA695', letterSpacing: '.1em', textTransform: 'uppercase', fontWeight: 700 }}>Restricted access</div>
          </div>
        </div>

        {error && <div className="alert alert-error" role="alert" style={{ marginBottom: 14 }}>{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="field" style={{ marginBottom: 14 }}>
            <label htmlFor="admin-email">Admin email</label>
            <div className="input-wrap"><Mail size={17} /><input id="admin-email" className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="admin@example.com" autoComplete="username" required /></div>
          </div>
          <div className="field" style={{ marginBottom: 16 }}>
            <label htmlFor="admin-pw">Password</label>
            <div className="input-wrap"><Lock size={17} /><input id="admin-pw" className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••••" autoComplete="current-password" required /></div>
          </div>
          <button type="submit" className="btn btn-amber btn-block" style={{ padding: 14 }} disabled={busy}>{busy ? 'Verifying…' : 'Sign in to console'} {!busy && <ArrowRight size={16} />}</button>
        </form>

        <p className="alt" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
          <Leaf size={14} /> <Link to="/" style={{ color: 'var(--amber)' }}>Return to user login</Link>
        </p>
        <p style={{ margin: '14px 0 0', fontSize: 11.5, color: '#7FA695', textAlign: 'center', lineHeight: 1.5 }}>Admin accounts are created on the server with <code style={{ fontFamily: 'var(--mono)' }}>npm run seed:admin</code>. No credentials live in this page.</p>
      </div>
    </div>
  );
};

export default AdminLogin;
