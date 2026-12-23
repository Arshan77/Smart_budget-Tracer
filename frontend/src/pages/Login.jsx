import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Leaf, Mail, Lock, Eye, EyeOff, ArrowRight, Activity, Target, Bot, TrendingUp, Sparkles, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const strengthOf = (p) => {
  let s = 0;
  if (p.length >= 8) s++;
  if (/[A-Za-z]/.test(p) && /\d/.test(p)) s++;
  if (p.length >= 12) s++;
  if (/[^A-Za-z0-9]/.test(p)) s++;
  return Math.min(s, 3);
};

const Login = () => {
  const navigate = useNavigate();
  const { login, register } = useAuth();
  const [mode, setMode] = useState('login');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const isLogin = mode === 'login';

  const switchMode = () => { setMode(isLogin ? 'register' : 'login'); setError(''); };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!isLogin && name.trim().length < 2) return setError('Please enter your name');
    if (!isLogin && (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password))) {
      return setError('Password must be 8+ characters and include a letter and a number');
    }
    setBusy(true);
    const res = isLogin ? await login(email, password) : await register(name, email, password);
    setBusy(false);
    if (!res.success) return setError(res.error);
    navigate(res.user.role === 'ADMIN' ? '/admin/dashboard' : '/dashboard', { replace: true });
  };

  const s = strengthOf(password);

  return (
    <div className="auth">
      <div className="auth-art">
        <span className="rings" />
        <div className="logo"><i><Leaf size={22} /></i>SmartSaver</div>
        <div>
          <div className="kicker">Personal finance, tended daily</div>
          <h2>Money,<br /><em>tended daily.</em></h2>
          <p>Not another spreadsheet. A calm ledger that watches your budgets, waters your savings goals, and tells you the truth before payday does.</p>
        </div>
        <div className="float f1"><TrendingUp size={16} />Saved this month <b>₹26,770</b></div>
        <div className="float f2"><Sparkles size={16} />On track · 61%</div>
        <div className="feat">
          <div><span className="tile"><Activity size={16} /></span>Live balance &amp; spending rhythm</div>
          <div><span className="tile"><Target size={16} /></span>Budgets that warn you early</div>
          <div><span className="tile"><Bot size={16} /></span>A private AI assistant for every rupee</div>
        </div>
      </div>

      <div className="auth-form">
        <div className="auth-box">
          <div className="kicker">{isLogin ? 'Welcome back' : 'Create account'}</div>
          <h1>{isLogin ? 'Sign in' : 'Join SmartSaver'}</h1>
          <p>{isLogin ? 'Your ledger is waiting. Pick up where you left off.' : 'One calm place for every rupee. Takes a minute.'}</p>

          {error && <div className="alert alert-error" role="alert" style={{ marginBottom: 14 }}>{error}</div>}

          <form onSubmit={handleSubmit} noValidate>
            {!isLogin && (
              <div className="field">
                <label htmlFor="lg-name">Full name</label>
                <div className="input-wrap"><Mail size={17} style={{ opacity: 0 }} /><input id="lg-name" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Priya Raghavan" autoComplete="name" required /></div>
              </div>
            )}
            <div className="field">
              <label htmlFor="lg-email">Email address</label>
              <div className="input-wrap"><Mail size={17} /><input id="lg-email" className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" required /></div>
            </div>
            <div className="field">
              <label htmlFor="lg-pw">Password</label>
              <div className="input-wrap">
                <Lock size={17} />
                <input id="lg-pw" className="input" type={showPw ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} placeholder={isLogin ? '••••••••' : '8+ chars, letter + number'} autoComplete={isLogin ? 'current-password' : 'new-password'} required style={{ paddingRight: 40 }} />
                <button type="button" onClick={() => setShowPw(!showPw)} aria-label={showPw ? 'Hide password' : 'Show password'} style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 0, color: 'var(--ink-2)', cursor: 'pointer', display: 'grid' }}>{showPw ? <EyeOff size={17} /> : <Eye size={17} />}</button>
              </div>
              {!isLogin && password && <div className="strength" aria-hidden="true">{[0, 1, 2].map((i) => <i key={i} className={i < s ? (s >= 3 ? 'on' : 'mid') : ''} />)}</div>}
            </div>

            {isLogin && (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '2px 0 18px', fontSize: 12.5 }}>
                <span style={{ display: 'flex', gap: 7, alignItems: 'center', color: 'var(--ink-2)', fontWeight: 600 }}><ShieldCheck size={14} /> Secured with httpOnly sessions</span>
              </div>
            )}

            <button type="submit" className="btn btn-amber btn-block" style={{ padding: 14, marginTop: isLogin ? 0 : 6 }} disabled={busy}>
              {busy ? 'Please wait…' : isLogin ? 'Sign in' : 'Create account'} {!busy && <ArrowRight size={16} />}
            </button>
          </form>

          <p className="alt">
            {isLogin ? 'New here? ' : 'Already have an account? '}
            <a href="#switch" onClick={(e) => { e.preventDefault(); switchMode(); }}>{isLogin ? 'Create an account' : 'Sign in'}</a>
            {' '}·{' '}
            <Link to="/admin" style={{ color: 'var(--forest)' }}>Admin portal</Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default Login;
