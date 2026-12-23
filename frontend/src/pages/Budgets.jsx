import { useEffect, useState, useCallback } from 'react';
import { Target, Trash2, AlertTriangle } from 'lucide-react';
import { api } from '../lib/api';
import { fmtINR } from '../lib/format';
import { EXPENSE_CATEGORIES, getCategory } from '../lib/categories';
import { Tile, Empty, Modal, useToast } from '../components/ui';

const Budgets = () => {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [cat, setCat] = useState('food');
  const [limit, setLimit] = useState('');
  const [busy, setBusy] = useState(false);
  const [removeTarget, setRemoveTarget] = useState(null);

  const load = useCallback(async () => {
    try { setData(await api.get('/budgets')); setError(''); }
    catch (e) { setError(e.message); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const save = async (e) => {
    e.preventDefault();
    const n = Number(limit);
    if (!Number.isFinite(n) || n <= 0) return toast.error('Limit must be a positive number');
    if (n > 1000000000) return toast.error('Limit is too large');
    setBusy(true);
    try {
      await api.post('/budgets', { category: cat, limit: n });
      setLimit('');
      await load();
      toast.success(`${getCategory(cat).label} budget set to ${fmtINR(Math.round(n * 100), { decimals: false })}/month`);
    } catch (err) { toast.error(err.message); }
    finally { setBusy(false); }
  };

  const confirmRemove = async () => {
    if (!removeTarget) return;
    try {
      await api.del(`/budgets/${encodeURIComponent(removeTarget)}`);
      await load();
      toast.success('Budget removed');
    } catch (err) { toast.error(err.message); }
    setRemoveTarget(null);
  };

  const monthLabel = data?.month ? new Date(`${data.month}-01T12:00:00`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }) : '';

  return (
    <div>
      <div className="top"><div><div className="kicker">Spending guardrails</div><h1>Budgets</h1><p>Gentle fences around each category. Set a monthly limit and watch the bars. Spending resets every calendar month.</p></div></div>
      {error && <div className="alert alert-error" role="alert" style={{ marginBottom: 14 }}>{error}</div>}

      <div className="card tint-amber" style={{ maxWidth: 600, marginBottom: 20 }}>
        <div className="card-head"><div><h3>Set monthly budget</h3><div className="sub">Updates the limit if this category already has one</div></div><span className="stamp amber">New limit</span></div>
        <form onSubmit={save} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: 12, alignItems: 'end' }}>
          <div className="field"><label htmlFor="b-cat">Category</label>
            <select id="b-cat" className="input" value={cat} onChange={(e) => setCat(e.target.value)}>{EXPENSE_CATEGORIES.map((c) => <option key={c.slug} value={c.slug}>{c.label}</option>)}</select>
          </div>
          <div className="field"><label htmlFor="b-limit">Monthly limit (₹)</label><input id="b-limit" className="input" type="number" min="1" step="0.01" value={limit} onChange={(e) => setLimit(e.target.value)} placeholder="e.g. 15000" required /></div>
          <button className="btn btn-amber" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
        </form>
      </div>

      <h3 style={{ fontFamily: 'var(--display)', margin: '0 0 12px', fontSize: 18 }}>Your budgets {monthLabel && <span style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--ink-2)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.08em' }}>· {monthLabel}</span>}</h3>

      {!data ? (
        <div className="budget-grid">{[1, 2, 3].map((i) => <div key={i} className="skeleton" style={{ height: 132, borderRadius: 24 }} />)}</div>
      ) : data.budgets.length === 0 ? (
        <div className="card"><Empty icon={<Target size={24} />} title="No budgets set">Pick a category and a monthly limit above. We track spending automatically.</Empty></div>
      ) : (
        <div className="budget-grid">
          {data.budgets.map((b) => {
            const c = getCategory(b.category); const Icon = c.icon;
            const over = b.status === 'over';
            const barClass = over ? 'over' : b.status === 'watch' ? 'watch' : 'ok';
            return (
              <div className="card" key={b.category} style={over ? { borderColor: 'rgba(201,79,61,.4)' } : undefined}>
                <div className="b-head">
                  <Tile tone={c.tone}><Icon size={20} /></Tile>
                  <div><b>{c.label}</b><small>{fmtINR(b.spentCents)} of {fmtINR(b.limitCents)}</small></div>
                  {over ? <span className="pill pill-red">Over {fmtINR(b.overCents, { decimals: false })}</span> : b.status === 'exact' ? <span className="pill pill-red">Limit hit</span> : b.status === 'watch' ? <span className="pill pill-amber">{Math.round(b.pct)}%</span> : <span className="pill pill-green">{Math.round(b.pct)}%</span>}
                  <button className="ic-btn" onClick={() => setRemoveTarget(b.category)} aria-label={`Remove ${c.label} budget`}><Trash2 size={16} /></button>
                </div>
                <div className="bar"><i className={barClass} style={{ width: `${Math.min(100, b.pct)}%` }} /></div>
                <div className="b-row">
                  {over ? <span>Over <b className="c-out">{fmtINR(b.overCents)}</b></span> : <span>Left <b>{fmtINR(b.remainingCents)}</b></span>}
                  <span>Limit <b>{fmtINR(b.limitCents, { decimals: false })}</b></span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {data?.unbudgeted?.length > 0 && (
        <div style={{ marginTop: 20 }}>
          <h3 style={{ fontFamily: 'var(--display)', margin: '0 0 12px', fontSize: 16 }}>Spending without a budget</h3>
          <div className="budget-grid">
            {data.unbudgeted.map((u) => {
              const c = getCategory(u.category); const Icon = c.icon;
              return (
                <div className="card" key={u.category}>
                  <div className="b-head" style={{ marginBottom: 8 }}><Tile tone={c.tone}><Icon size={20} /></Tile><div><b>{c.label}</b><small>Spent {fmtINR(u.spentCents)} this month</small></div><span className="pill pill-muted">No limit</span></div>
                  <button className="btn btn-ghost btn-sm btn-block" onClick={() => { setCat(u.category); setLimit(String(Math.ceil(u.spentCents / 100 / 500) * 500 + 1000)); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>Set a limit for {c.label}</button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {removeTarget && (
        <Modal title="Remove budget?" onClose={() => setRemoveTarget(null)}>
          <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', marginBottom: 16 }}>
            <Tile tone="coral" size={42}><AlertTriangle size={20} /></Tile>
            <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.5, color: 'var(--ink-2)' }}>Stop tracking a monthly limit for <b style={{ color: 'var(--ink)' }}>{getCategory(removeTarget).label}</b>? Your transactions are not deleted.</p>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button className="btn btn-ghost" style={{ flex: 1 }} onClick={() => setRemoveTarget(null)}>Keep budget</button>
            <button className="btn btn-danger" style={{ flex: 1 }} onClick={confirmRemove}>Remove</button>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default Budgets;
