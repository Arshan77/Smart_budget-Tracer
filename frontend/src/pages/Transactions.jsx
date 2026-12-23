import { useEffect, useMemo, useState, useCallback } from 'react';
import { Plus, Trash2, TrendingUp, TrendingDown, Wallet, Search, AlertTriangle, Utensils } from 'lucide-react';
import { api } from '../lib/api';
import { fmtINR, fmtDate, toDateInput } from '../lib/format';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, PAYMENT_METHODS, getCategory } from '../lib/categories';
import { Tile, Empty, Modal, useToast } from '../components/ui';

const emptyIncome = () => ({ title: '', amount: '', category: 'salary', date: toDateInput(new Date()), paymentMethod: 'UPI' });
const emptyExpense = () => ({ title: '', amount: '', category: 'food', date: toDateInput(new Date()), paymentMethod: 'UPI' });

const AmountInput = ({ id, value, onChange }) => (
  <input id={id} className="input" type="number" inputMode="decimal" min="0.01" step="0.01" value={value} onChange={(e) => onChange(e.target.value)} placeholder="0.00" required aria-label="Amount in rupees" />
);

const Transactions = () => {
  const toast = useToast();
  const [txs, setTxs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [income, setIncome] = useState(emptyIncome());
  const [expense, setExpense] = useState(emptyExpense());
  const [busy, setBusy] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');

  const load = useCallback(async () => {
    try { const d = await api.get('/transactions'); setTxs(d.transactions); setError(''); }
    catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const totals = useMemo(() => {
    const now = new Date();
    const inMonth = txs.filter((t) => { const d = new Date(t.date); return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear(); });
    const sum = (arr, type) => arr.filter((t) => t.type === type).reduce((s, t) => s + t.amountCents, 0);
    return { income: sum(inMonth, 'income'), expense: sum(inMonth, 'expense'), net: sum(inMonth, 'income') - sum(inMonth, 'expense') };
  }, [txs]);

  const visible = useMemo(() => txs.filter((t) => {
    if (filter !== 'all' && t.type !== filter) return false;
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      return t.title.toLowerCase().includes(q) || t.category.includes(q) || getCategory(t.category).label.toLowerCase().includes(q);
    }
    return true;
  }), [txs, filter, query]);

  const validate = (d) => {
    if (!d.title.trim()) return 'Title is required';
    const amt = Number(d.amount);
    if (!Number.isFinite(amt) || amt <= 0) return 'Amount must be a positive number';
    if (amt > 1000000000) return 'Amount is too large';
    if (!d.date) return 'Date is required';
    return null;
  };

  const submit = async (e, type) => {
    e.preventDefault();
    const data = type === 'income' ? income : expense;
    const v = validate(data);
    if (v) return toast.error(v);
    setBusy(type);
    try {
      const { transaction } = await api.post('/transactions', { ...data, type, amount: Number(data.amount) });
      setTxs((p) => [transaction, ...p].sort((a, b) => new Date(b.date) - new Date(a.date)));
      if (type === 'income') setIncome(emptyIncome()); else setExpense(emptyExpense());
      toast.success(`${type === 'income' ? 'Income' : 'Expense'} added: ${fmtINR(transaction.amountCents)}`);
    } catch (err) { toast.error(err.message); }
    finally { setBusy(null); }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.del(`/transactions/${deleteTarget.id}`);
      setTxs((p) => p.filter((t) => t.id !== deleteTarget.id));
      toast.success('Transaction deleted');
    } catch (err) { toast.error(err.message); }
    setDeleteTarget(null);
  };

  return (
    <div>
      <div className="top">
        <div><div className="kicker">Ledger</div><h1>Transactions</h1><p>Every rupee in and out — one clean line at a time.</p></div>
      </div>

      {error && <div className="alert alert-error" role="alert" style={{ marginBottom: 14 }}>{error}</div>}

      <div className="sum-strip">
        <div className="sum"><Tile tone="leaf" size={34}><TrendingUp size={16} /></Tile><div><small>Income this month</small><b className="c-in">{fmtINR(totals.income)}</b></div></div>
        <div className="sum"><Tile tone="coral" size={34}><TrendingDown size={16} /></Tile><div><small>Expenses this month</small><b className="c-out">{fmtINR(totals.expense)}</b></div></div>
        <div className="sum"><Tile tone="amber" size={34}><Wallet size={16} /></Tile><div><small>Net this month</small><b>{fmtINR(totals.net)}</b></div></div>
      </div>

      <div className="two-col">
        <div className="card form-card tint-leaf">
          <h3><Tile tone="leaf" size={38}><TrendingUp size={19} /></Tile>Add income</h3>
          <form className="form-grid" onSubmit={(e) => submit(e, 'income')}>
            <div className="field full"><label htmlFor="inc-title">Title</label><input id="inc-title" className="input" value={income.title} onChange={(e) => setIncome({ ...income, title: e.target.value })} placeholder="e.g. Monthly salary" maxLength={120} required /></div>
            <div className="field"><label htmlFor="inc-amt">Amount (₹)</label><AmountInput id="inc-amt" value={income.amount} onChange={(v) => setIncome({ ...income, amount: v })} /></div>
            <div className="field"><label htmlFor="inc-date">Date</label><input id="inc-date" className="input" type="date" value={income.date} onChange={(e) => setIncome({ ...income, date: e.target.value })} required /></div>
            <div className="field"><label htmlFor="inc-cat">Category</label><select id="inc-cat" className="input" value={income.category} onChange={(e) => setIncome({ ...income, category: e.target.value })}>{INCOME_CATEGORIES.map((c) => <option key={c.slug} value={c.slug}>{c.label}</option>)}</select></div>
            <div className="field"><label htmlFor="inc-pm">Payment mode</label><select id="inc-pm" className="input" value={income.paymentMethod} onChange={(e) => setIncome({ ...income, paymentMethod: e.target.value })}>{PAYMENT_METHODS.map((m) => <option key={m}>{m}</option>)}</select></div>
            <button className="btn btn-forest full" disabled={busy === 'income'}><Plus size={16} />{busy === 'income' ? 'Adding…' : 'Add income'}</button>
          </form>
        </div>

        <div className="card form-card tint-coral">
          <h3><Tile tone="coral" size={38}><TrendingDown size={19} /></Tile>Add expense</h3>
          <form className="form-grid" onSubmit={(e) => submit(e, 'expense')}>
            <div className="field full"><label htmlFor="exp-title">Title</label><input id="exp-title" className="input" value={expense.title} onChange={(e) => setExpense({ ...expense, title: e.target.value })} placeholder="e.g. Groceries" maxLength={120} required /></div>
            <div className="field"><label htmlFor="exp-amt">Amount (₹)</label><AmountInput id="exp-amt" value={expense.amount} onChange={(v) => setExpense({ ...expense, amount: v })} /></div>
            <div className="field"><label htmlFor="exp-date">Date</label><input id="exp-date" className="input" type="date" value={expense.date} onChange={(e) => setExpense({ ...expense, date: e.target.value })} required /></div>
            <div className="field"><label htmlFor="exp-cat">Category</label><select id="exp-cat" className="input" value={expense.category} onChange={(e) => setExpense({ ...expense, category: e.target.value })}>{EXPENSE_CATEGORIES.map((c) => <option key={c.slug} value={c.slug}>{c.label}</option>)}</select></div>
            <div className="field"><label htmlFor="exp-pm">Payment mode</label><select id="exp-pm" className="input" value={expense.paymentMethod} onChange={(e) => setExpense({ ...expense, paymentMethod: e.target.value })}>{PAYMENT_METHODS.map((m) => <option key={m}>{m}</option>)}</select></div>
            <button className="btn btn-amber full" disabled={busy === 'expense'}><Plus size={16} />{busy === 'expense' ? 'Adding…' : 'Add expense'}</button>
          </form>
        </div>
      </div>

      <div className="card">
        <div className="card-head" style={{ alignItems: 'center', flexWrap: 'wrap' }}>
          <div><h3>All transactions</h3><div className="sub">{txs.length} record{txs.length === 1 ? '' : 's'}</div></div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <div className="input-wrap" style={{ width: 210 }}><Search size={17} /><input className="input" placeholder="Search ledger..." value={query} onChange={(e) => setQuery(e.target.value)} style={{ paddingTop: 8, paddingBottom: 8 }} aria-label="Search transactions" /></div>
            <div className="seg">{[['all', 'All'], ['income', 'Income'], ['expense', 'Expense']].map(([k, l]) => <button key={k} className={filter === k ? 'on' : ''} onClick={() => setFilter(k)}>{l}</button>)}</div>
          </div>
        </div>

        {loading ? (
          <div style={{ display: 'grid', gap: 10 }}>{[1, 2, 3].map((i) => <div key={i} className="skeleton" style={{ height: 56 }} />)}</div>
        ) : visible.length === 0 ? (
          <Empty icon={<Utensils size={24} />} title={txs.length === 0 ? 'No transactions yet' : 'Nothing matches'}>
            {txs.length === 0 ? 'Add your first income or expense above to start your ledger.' : 'Try a different search or filter.'}
          </Empty>
        ) : (
          <div className="ledger">
            {visible.map((t) => {
              const cat = getCategory(t.category); const Icon = cat.icon;
              return (
                <div className="lrow" key={t.id}>
                  <Tile tone={t.type === 'income' ? 'leaf' : cat.tone} size={40}><Icon size={19} /></Tile>
                  <div className="meta"><b>{t.title}</b><small>{cat.label} · {t.paymentMethod} · {fmtDate(t.date)}</small></div>
                  <span className={`amt ${t.type === 'income' ? 'in' : 'out'}`}>{t.type === 'income' ? '+' : '−'}{fmtINR(t.amountCents)}</span>
                  <button className="ic-btn" onClick={() => setDeleteTarget(t)} aria-label={`Delete ${t.title}`}><Trash2 size={16} /></button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {deleteTarget && (
        <Modal title="Delete transaction?" onClose={() => setDeleteTarget(null)}>
          <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', marginBottom: 16 }}>
            <Tile tone="coral" size={42}><AlertTriangle size={20} /></Tile>
            <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.5, color: 'var(--ink-2)' }}>
              Remove <b style={{ color: 'var(--ink)' }}>{deleteTarget.title}</b> ({deleteTarget.type === 'income' ? '+' : '−'}{fmtINR(deleteTarget.amountCents)}) from your ledger? This cannot be undone.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button className="btn btn-ghost" style={{ flex: 1 }} onClick={() => setDeleteTarget(null)}>Cancel</button>
            <button className="btn btn-danger" style={{ flex: 1 }} onClick={confirmDelete}>Yes, delete</button>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default Transactions;
