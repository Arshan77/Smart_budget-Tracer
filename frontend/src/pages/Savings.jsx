import { useEffect, useState, useCallback } from 'react';
import { Plus, Trash2, PiggyBank, ArrowUpCircle, ArrowDownCircle, Check, AlertTriangle, X } from 'lucide-react';
import { api } from '../lib/api';
import { fmtINR, fmtDate, toDateInput } from '../lib/format';
import { GOAL_ICONS, getGoalIcon } from '../lib/goalIcons';
import { Tile, Ring, Empty, Modal, useToast } from '../components/ui';

const Savings = () => {
  const toast = useToast();
  const [goals, setGoals] = useState(null);
  const [error, setError] = useState('');
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ title: '', targetAmount: '', icon: 'target', targetDate: '' });
  const [busy, setBusy] = useState(false);
  const [fundId, setFundId] = useState(null);
  const [fundAmount, setFundAmount] = useState('');
  const [fundBusy, setFundBusy] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const load = useCallback(async () => {
    try { const d = await api.get('/savings'); setGoals(d.goals); setError(''); }
    catch (e) { setError(e.message); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const createGoal = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) return toast.error('Goal name is required');
    const n = Number(form.targetAmount);
    if (!Number.isFinite(n) || n < 1) return toast.error('Target must be at least ₹1');
    if (n > 1000000000) return toast.error('Target is too large');
    setBusy(true);
    try {
      const { goal } = await api.post('/savings', { ...form, targetAmount: n, targetDate: form.targetDate || null });
      setGoals((p) => [goal, ...(p || [])]);
      setForm({ title: '', targetAmount: '', icon: 'target', targetDate: '' });
      setAdding(false);
      toast.success(`Goal "${goal.title}" created`);
    } catch (err) { toast.error(err.message); }
    finally { setBusy(false); }
  };

  const allocate = async (e, goal, sign = 1) => {
    e.preventDefault();
    const n = Number(fundAmount);
    if (!Number.isFinite(n) || n <= 0) return toast.error('Enter a positive amount');
    setFundBusy(true);
    try {
      const r = await api.post(`/savings/${goal.id}/allocate`, { amount: sign * n });
      setGoals((p) => p.map((g) => (g.id === goal.id ? r.goal : g)));
      setFundId(null); setFundAmount('');
      // Server tells us exactly what happened — including when the amount was capped at the remaining target.
      if (r.capped) toast.info(r.message); else toast.success(r.message);
    } catch (err) { toast.error(err.message); }
    finally { setFundBusy(false); }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.del(`/savings/${deleteTarget.id}`);
      setGoals((p) => p.filter((g) => g.id !== deleteTarget.id));
      toast.success('Goal deleted');
    } catch (err) { toast.error(err.message); }
    setDeleteTarget(null);
  };

  return (
    <div>
      <div className="top">
        <div><div className="kicker">Future you</div><h1>Savings goals</h1><p>Pick a clean icon for each goal. You can never save more than the target — extra additions are automatically capped.</p></div>
        <button className="btn btn-amber" onClick={() => setAdding(!adding)}><Plus size={16} />{adding ? 'Close' : 'New goal'}</button>
      </div>
      {error && <div className="alert alert-error" role="alert" style={{ marginBottom: 14 }}>{error}</div>}

      {adding && (
        <form className="card tint-amber" style={{ marginBottom: 20 }} onSubmit={createGoal}>
          <div className="card-head"><div><h3>Define a milestone</h3><div className="sub">Name it, price it, pick an icon</div></div></div>
          <div style={{ display: 'grid', gridTemplateColumns: '1.6fr 1fr 1.7fr 1fr auto', gap: 12, alignItems: 'end' }} className="goal-form">
            <div className="field"><label htmlFor="g-title">Goal name</label><input id="g-title" className="input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Dream vacation" maxLength={80} required /></div>
            <div className="field"><label htmlFor="g-amt">Target (₹)</label><input id="g-amt" className="input" type="number" min="1" step="0.01" value={form.targetAmount} onChange={(e) => setForm({ ...form, targetAmount: e.target.value })} placeholder="50000" required /></div>
            <div className="field"><label>Icon</label>
              <div className="icon-pick" role="radiogroup" aria-label="Goal icon">
                {GOAL_ICONS.slice(0, 6).map((g) => { const I = g.icon; return (
                  <button type="button" key={g.slug} role="radio" aria-checked={form.icon === g.slug} aria-label={g.label} className={`tile ${form.icon === g.slug ? 'on' : ''}`} onClick={() => setForm({ ...form, icon: g.slug })}><I size={18} /></button>
                ); })}
              </div>
            </div>
            <div className="field"><label htmlFor="g-date">Target date</label><input id="g-date" className="input" type="date" value={form.targetDate} min={toDateInput(new Date())} onChange={(e) => setForm({ ...form, targetDate: e.target.value })} /></div>
            <button className="btn btn-amber" disabled={busy}>{busy ? 'Saving…' : 'Save goal'}</button>
          </div>
        </form>
      )}

      {!goals ? (
        <div className="goal-grid">{[1, 2, 3].map((i) => <div key={i} className="skeleton" style={{ height: 220, borderRadius: 24 }} />)}</div>
      ) : goals.length === 0 ? (
        <div className="card"><Empty icon={<PiggyBank size={24} />} title="No goals yet">Create a savings goal above and start allocating funds. Smart insights will use it on your dashboard.</Empty></div>
      ) : (
        <div className="goal-grid">
          {goals.map((goal) => {
            const gi = getGoalIcon(goal.icon); const Icon = gi.icon;
            const complete = goal.isComplete;
            return (
              <div className="card goal" key={goal.id} style={complete ? { background: 'linear-gradient(180deg,var(--leaf-100),var(--surface) 130px)' } : undefined}>
                <div className="goal-top">
                  <Tile tone={gi.tone} size={48}><Icon size={22} /></Tile>
                  <div><b>{goal.title}</b><small>{goal.targetDate ? `Target · ${fmtDate(goal.targetDate)}` : 'No target date'}</small></div>
                  {complete ? <span className="stamp green" style={{ marginLeft: 'auto' }}>Done</span> : <button className="ic-btn" style={{ marginLeft: 'auto' }} onClick={() => setDeleteTarget(goal)} aria-label={`Delete ${goal.title}`}><Trash2 size={18} /></button>}
                </div>
                <div className="goal-mid">
                  <Ring pct={goal.progressPct} color={complete ? 'var(--leaf)' : gi.tone === 'amber' ? 'var(--amber)' : gi.tone === 'coral' ? 'var(--coral)' : '#186049'}>{goal.isComplete ? <Check size={22} /> : `${Math.round(goal.progressPct)}%`}</Ring>
                  <div className="nums">
                    <b>{fmtINR(goal.savedCents, { decimals: false })}</b>
                    <small>saved of {fmtINR(goal.targetCents, { decimals: false })}</small>
                    {!complete && goal.pace?.remainingCents > 0 && (
                      <div style={{ marginTop: 6, fontSize: 11.5, color: 'var(--ink-2)', fontFamily: 'var(--mono)' }}>
                        {goal.pace.dailyCents ? `${fmtINR(goal.pace.dailyCents, { decimals: false })}/day · ${goal.pace.daysLeft}d left` : 'Set a future date for a pace'}
                      </div>
                    )}
                  </div>
                </div>

                {complete ? (
                  <div className="pill pill-green" style={{ justifyContent: 'center', padding: 10 }}><Check size={16} />Goal complete — fully funded</div>
                ) : fundId === goal.id ? (
                  <form onSubmit={(e) => allocate(e, goal, 1)} style={{ borderTop: '1px solid var(--line)', paddingTop: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <input className="input" type="number" min="0.01" step="0.01" value={fundAmount} onChange={(e) => setFundAmount(e.target.value)} placeholder={`Up to ${fmtINR(goal.targetCents - goal.savedCents, { decimals: false })}`} autoFocus required aria-label="Amount to add" />
                      <button type="submit" className="btn btn-forest" disabled={fundBusy} aria-label="Add funds"><ArrowUpCircle size={18} /></button>
                      <button type="button" className="btn btn-ghost" onClick={() => { setFundId(null); setFundAmount(''); }} aria-label="Cancel"><X size={16} /></button>
                    </div>
                    <span style={{ fontFamily: 'var(--mono)', fontSize: 10, color: 'var(--ink-2)', textTransform: 'uppercase', letterSpacing: '.06em' }}>{fmtINR(goal.targetCents - goal.savedCents)} left to reach target · adding more will be capped</span>
                  </form>
                ) : (
                  <button className="btn btn-soft btn-block" onClick={() => { setFundId(goal.id); setFundAmount(''); }}><Plus size={16} />Allocate funds</button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {deleteTarget && (
        <Modal title="Delete goal?" onClose={() => setDeleteTarget(null)}>
          <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', marginBottom: 16 }}>
            <Tile tone="coral" size={42}><AlertTriangle size={20} /></Tile>
            <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.5, color: 'var(--ink-2)' }}>Delete <b style={{ color: 'var(--ink)' }}>{deleteTarget.title}</b> and its {fmtINR(deleteTarget.savedCents, { decimals: false })} saved record? This cannot be undone.</p>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button className="btn btn-ghost" style={{ flex: 1 }} onClick={() => setDeleteTarget(null)}>Keep goal</button>
            <button className="btn btn-danger" style={{ flex: 1 }} onClick={confirmDelete}>Delete</button>
          </div>
        </Modal>
      )}
      <style>{`@media (max-width: 900px){ .goal-form{grid-template-columns:1fr !important} }`}</style>
    </div>
  );
};

export default Savings;
