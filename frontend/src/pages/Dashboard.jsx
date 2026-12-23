import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { Download, Plus, Megaphone, TrendingUp, TrendingDown, PiggyBank, Sparkles, ArrowRight, Calendar, Menu, Utensils } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { fmtINR, fmtDate } from '../lib/format';
import { getCategory, CATEGORY_CHART_COLORS } from '../lib/categories';
import { Ring, Tile, Empty } from '../components/ui';

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
};

const Dashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [summary, setSummary] = useState(null);
  const [recent, setRecent] = useState([]);
  const [announcement, setAnnouncement] = useState(null);
  const [error, setError] = useState('');
  const [range, setRange] = useState('30d');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  useEffect(() => {
    let cancelled = false;
    const qs = new URLSearchParams({ range });
    if (range === 'custom') { if (from) qs.set('from', from); if (to) qs.set('to', to); }
    Promise.all([api.get(`/summary?${qs}`), api.get('/transactions')])
      .then(([s, t]) => { if (cancelled) return; setSummary(s); setRecent(t.transactions.slice(0, 5)); setError(''); })
      .catch((e) => { if (!cancelled) setError(e.message); });
    return () => { cancelled = true; };
  }, [range, from, to]);
  useEffect(() => { api.get('/announcements/active', { auth: false }).then((d) => setAnnouncement(d.announcement)).catch(() => {}); }, []);

  const chartData = useMemo(() => (summary?.period.byDay || []).map((d) => ({
    name: new Date(d.date + 'T12:00:00').toLocaleDateString('en-IN', { month: 'short', day: 'numeric' }),
    income: d.incomeCents / 100,
    expenses: d.expenseCents / 100,
  })), [summary]);

  const pieData = useMemo(() => (summary?.period.byCategory || []).map((c) => ({
    name: getCategory(c.category).label, value: c.valueCents / 100,
  })), [summary]);

  const exportCsv = async () => {
    try {
      const t = await api.get('/transactions');
      const rows = [['Date', 'Title', 'Type', 'Category', 'Payment', 'Amount (INR)'],
        ...t.transactions.map((x) => [new Date(x.date).toISOString().slice(0, 10), `"${x.title.replace(/"/g, '""')}"`, x.type, x.category, x.paymentMethod, (x.amountCents / 100).toFixed(2)])];
      const blob = new Blob([rows.map((r) => r.join(',')).join('\n')], { type: 'text/csv' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = `smartsaver-transactions-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
      URL.revokeObjectURL(url);
    } catch (e) { setError(e.message); }
  };

  const insightGoal = useMemo(() => {
    const goals = (summary?.goals || []).filter((g) => !g.isComplete).sort((a, b) => b.progressPct - a.progressPct);
    return goals[0] || null;
  }, [summary]);

  if (error && !summary) return <div className="alert alert-error" role="alert">{error}</div>;
  if (!summary) {
    return (
      <div>
        <div className="skeleton" style={{ height: 60, width: '45%', marginBottom: 20 }} />
        {announcement && (
        <div className="banner" role="status"><Megaphone size={16} style={{ flex: 'none' }} /><span>{announcement.message}</span></div>
      )}

      <div className="hero"><div className="skeleton" style={{ height: 236, borderRadius: 28 }} /><div className="skeleton" style={{ height: 236, borderRadius: 24 }} /></div>
        <div className="skeleton" style={{ height: 300, borderRadius: 24 }} />
      </div>
    );
  }

  const m = summary.month;
  const balanceWhole = Math.floor(summary.balanceCents / 100);
  const balancePaise = String(Math.abs(summary.balanceCents % 100)).padStart(2, '0');
  const today = new Date();
  const spendPct = m.spentPctOfIncome ?? 0;
  const ahead = m.expenseCents === 0 ? null : (m.idealPct - spendPct);

  return (
    <div>
      <div className="top">
        <div>
          <div className="kicker">{today.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</div>
          <h1>{greeting()}, {String(user?.name || 'there').split(' ')[0]}.</h1>
          <p>Here is your money at a glance.</p>
        </div>
        <div className="top-actions">
          <button className="btn btn-ghost" onClick={exportCsv}><Download size={16} />Export</button>
          <button className="btn btn-amber" onClick={() => navigate('/transactions')}><Plus size={16} />Add transaction</button>
        </div>
      </div>

      <div className="hero">
        <div className="balance">
          <div className="lbl">Total balance <span className="stamp">● Live</span></div>
          <div className="amount">{summary.balanceCents < 0 ? '−' : ''}₹{Math.abs(balanceWhole).toLocaleString('en-IN')}<small>.{balancePaise}</small></div>
          <div className="delta"><Sparkles size={14} /><b>All-time</b> balance from {fmtINR(summary.allTime.incomeCents, { decimals: false })} in − {fmtINR(summary.allTime.expenseCents, { decimals: false })} out</div>
          <div className="foot">
            <div className="mini"><i className="in"><TrendingUp size={14} /></i>Income <b>{fmtINR(summary.period.incomeCents, { decimals: false })}</b></div>
            <div className="mini"><i className="out"><TrendingDown size={14} /></i>Spent <b>{fmtINR(summary.period.expenseCents, { decimals: false })}</b></div>
            <div className="mini"><i className="sv"><PiggyBank size={14} /></i>Saved <b>{fmtINR(summary.period.incomeCents - summary.period.expenseCents, { decimals: false })}</b></div>
          </div>
        </div>

        <div className="card pace">
          <div className="card-head" style={{ marginBottom: 0, paddingBottom: 0, borderBottom: 0 }}>
            <div><h3>Monthly pace</h3><div className="sub">{new Date().toLocaleDateString('en-IN', { month: 'long' })} · day {m.dayOfMonth} of {m.daysInMonth}</div></div>
            <span className={`stamp ${spendPct > 90 ? 'red' : spendPct > 70 ? 'amber' : 'green'}`}>{spendPct > 90 ? 'Hot' : spendPct > 70 ? 'Watch' : 'Calm'}</span>
          </div>
          {m.incomeCents === 0 && m.expenseCents === 0 ? (
            <p style={{ margin: 0, color: 'var(--ink-2)', fontSize: 13 }}>Add your income and a few expenses this month to see your pace.</p>
          ) : (
            <>
              <div className="pace-top">
                <Ring pct={spendPct} color={spendPct > 90 ? 'var(--coral)' : spendPct > 70 ? 'var(--amber)' : 'var(--leaf)'}>{m.spentPctOfIncome === null ? '—' : `${Math.round(spendPct)}%`}</Ring>
                <div>
                  <h4>Spent {fmtINR(m.expenseCents, { decimals: false })}</h4>
                  <p>{m.incomeCents > 0 ? `of ${fmtINR(m.incomeCents, { decimals: false })} income — ${fmtINR(Math.max(0, m.incomeCents - m.expenseCents), { decimals: false })} left.${ahead !== null ? (ahead >= 0 ? ` You are ${ahead.toFixed(0)}% ahead of the month's pace.` : ` You are ${Math.abs(ahead).toFixed(0)}% behind the month's pace.`) : ''}` : 'No income recorded this month yet.'}</p>
                </div>
              </div>
              <div>
                <div className="bar"><i style={{ width: `${Math.min(100, spendPct)}%`, background: spendPct > 90 ? 'var(--coral)' : undefined }} /><span className="tick" style={{ left: `${m.idealPct}%` }} /></div>
                <div className="meta"><span>Your spend</span><span>Month elapsed · {m.idealPct}%</span></div>
              </div>
              {m.overBudget?.length > 0 && (
                <div className="alert alert-error" style={{ padding: '8px 11px', fontSize: 12 }}>Over budget in {m.overBudget.map((b) => `${getCategory(b.category).label} (${fmtINR(b.overCents, { decimals: false })})`).join(', ')}</div>
              )}
            </>
          )}
        </div>
      </div>

      {insightGoal && (
        <div className="insight">
          <Tile><Sparkles size={22} /></Tile>
          <div>
            <div className="k">Smart insight · Savings goal</div>
            <div className="t">You are <b>{fmtINR(insightGoal.pace.remainingCents, { decimals: false })}</b> away from your <b>{insightGoal.title}</b> goal ({insightGoal.progressPct}% done).{insightGoal.pace.dailyCents ? ` Saving ${fmtINR(insightGoal.pace.dailyCents, { decimals: false })} a day gets you there on time.` : ''}</div>
          </div>
          <button className="btn btn-ghost btn-sm link" onClick={() => navigate('/savings')}>View goal <ArrowRight size={14} /></button>
        </div>
      )}

      <div className="filters">
        <div className="seg" role="tablist" aria-label="Date range">
          {[['30d', '30 days'], ['3m', '3 months'], ['all', 'All time'], ['custom', 'Custom']].map(([k, l]) => (
            <button key={k} className={range === k ? 'on' : ''} onClick={() => setRange(k)}>{l}</button>
          ))}
        </div>
        {range === 'custom' && (
          <>
            <input className="input" type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From date" style={{ width: 'auto', padding: '8px 10px' }} />
            <span style={{ color: 'var(--ink-2)', fontSize: 12 }}>to</span>
            <input className="input" type="date" value={to} onChange={(e) => setTo(e.target.value)} aria-label="To date" style={{ width: 'auto', padding: '8px 10px' }} />
          </>
        )}
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--ink-2)', fontWeight: 600 }}><Calendar size={14} />{fmtDate(new Date())}</span>
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-head">
            <div><h3>Cash flow</h3><div className="sub">Income vs expenses · selected period</div></div>
            <div className="legend"><span><i style={{ background: 'var(--leaf)' }} />Income</span><span><i style={{ background: 'var(--amber)' }} />Expenses</span></div>
          </div>
          {chartData.length === 0 ? (
            <Empty icon={<TrendingUp size={24} />} title="No transactions in this period">Add income or expenses and your cash flow appears here.</Empty>
          ) : (
            <div style={{ height: 260 }}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 8, right: 8, left: 4, bottom: 0 }}>
                  <defs>
                    <linearGradient id="gIn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#4A943E" stopOpacity={0.28} /><stop offset="1" stopColor="#4A943E" stopOpacity={0} /></linearGradient>
                    <linearGradient id="gEx" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#D98327" stopOpacity={0.26} /><stop offset="1" stopColor="#D98327" stopOpacity={0} /></linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="2 4" stroke="var(--line)" vertical={false} />
                  <XAxis dataKey="name" stroke="var(--ink-2)" tick={{ fill: 'var(--ink-2)', fontSize: 10, fontFamily: 'JetBrains Mono, monospace' }} axisLine={false} tickLine={false} minTickGap={20} />
                  <YAxis stroke="var(--ink-2)" width={70} tick={{ fill: 'var(--ink-2)', fontSize: 10, fontFamily: 'JetBrains Mono, monospace' }} axisLine={false} tickLine={false} tickFormatter={(v) => `₹${v >= 1000 ? `${(v / 1000).toFixed(v % 1000 ? 1 : 0)}k` : v}`} />
                  <Tooltip contentStyle={{ backgroundColor: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 12, fontFamily: 'Manrope, sans-serif', fontSize: 12 }} formatter={(v) => fmtINR(Math.round(v * 100))} />
                  <Area type="monotone" dataKey="income" name="Income" stroke="#4A943E" strokeWidth={3} fill="url(#gIn)" />
                  <Area type="monotone" dataKey="expenses" name="Expenses" stroke="#D98327" strokeWidth={3} fill="url(#gEx)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-head"><div><h3>Where money went</h3><div className="sub">Expense breakdown</div></div></div>
          {pieData.length === 0 ? (
            <Empty icon={<Utensils size={24} />} title="No expenses yet">Your category breakdown will show up here.</Empty>
          ) : (
            <div className="donut-wrap">
              <div style={{ position: 'relative', width: 150, height: 150, flex: 'none' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={pieData} innerRadius={54} outerRadius={72} paddingAngle={3} dataKey="value" stroke="none">
                      {pieData.map((_, i) => <Cell key={i} fill={CATEGORY_CHART_COLORS[i % CATEGORY_CHART_COLORS.length]} />)}
                    </Pie>
                    <Tooltip contentStyle={{ backgroundColor: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 12, fontFamily: 'Manrope, sans-serif', fontSize: 12 }} formatter={(v) => fmtINR(Math.round(v * 100))} />
                  </PieChart>
                </ResponsiveContainer>
                <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', fontFamily: 'var(--display)', fontWeight: 700, fontSize: 15, pointerEvents: 'none' }}>{fmtINR(summary.period.expenseCents, { decimals: false })}</div>
              </div>
              <div className="donut-legend">
                {pieData.slice(0, 6).map((e, i) => (
                  <div className="dl" key={e.name}><i style={{ background: CATEGORY_CHART_COLORS[i % CATEGORY_CHART_COLORS.length] }} /><span>{e.name}</span><b>{fmtINR(Math.round(e.value * 100), { decimals: false })}</b></div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <div className="card-head">
          <div><h3>Recent transactions</h3><div className="sub">Latest activity</div></div>
          <button className="btn btn-ghost btn-sm" onClick={() => navigate('/transactions')}>Full ledger <ArrowRight size={14} /></button>
        </div>
        {recent.length === 0 ? (
          <Empty icon={<Plus size={24} />} title="Nothing recorded yet">Head to Transactions to add your first income or expense.</Empty>
        ) : (
          <div className="ledger">
            {recent.map((t) => {
              const cat = getCategory(t.category); const Icon = cat.icon;
              return (
                <div className="lrow" key={t.id}>
                  <Tile tone={t.type === 'income' ? 'leaf' : cat.tone} size={40}><Icon size={19} /></Tile>
                  <div className="meta"><b>{t.title}</b><small>{cat.label} · {t.paymentMethod} · {fmtDate(t.date)}</small></div>
                  <span className={`amt ${t.type === 'income' ? 'in' : 'out'}`}>{t.type === 'income' ? '+' : '−'}{fmtINR(t.amountCents)}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default Dashboard;
