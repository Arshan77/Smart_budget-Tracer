import { useContext, useMemo, useState } from 'react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { TrendingUp, TrendingDown, IndianRupee, Calendar } from 'lucide-react';
import { BudgetContext } from '../context/BudgetContext';

const COLORS = ['#8b5cf6', '#ec4899', '#3b82f6', '#10b981', '#f59e0b', '#14b8a6', '#ef4444'];

const formatRupees = (value) => {
  return value.toLocaleString('en-IN', {
    maximumFractionDigits: 2,
    minimumFractionDigits: 2
  });
};

const Dashboard = () => {
  const { transactions, savingsGoals = [] } = useContext(BudgetContext);

  const [filterType, setFilterType] = useState('last-month'); // 'last-month', 'all-time', 'custom'
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');

  const { totalBalance, monthlyIncome, monthlyExpenses, chartData, pieData, monthsActive } = useMemo(() => {
    let allTimeIncome = 0;
    let allTimeExpenses = 0;

    let periodIncome = 0;
    let periodExpenses = 0;
    const categoryTotals = {};
    const dailyTotals = {};

    const today = new Date();
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(today.getDate() - 30);

    const customStart = customStartDate ? new Date(customStartDate) : new Date(0);
    const customEnd = customEndDate ? new Date(customEndDate) : new Date();
    customEnd.setHours(23, 59, 59, 999);

    transactions.forEach(t => {
      const tDate = new Date(t.date);
      
      // Calculate all-time summaries for total balance
      if (t.type === 'income') allTimeIncome += t.amount;
      if (t.type === 'expense') allTimeExpenses += t.amount;

      // Determine if transaction is within the selected period
      let inPeriod = false;
      if (filterType === 'all-time') {
        inPeriod = true;
      } else if (filterType === 'last-month') {
        inPeriod = tDate >= thirtyDaysAgo && tDate <= today;
      } else if (filterType === 'custom') {
        inPeriod = tDate >= customStart && tDate <= customEnd;
      }

      if (inPeriod) {
        if (t.type === 'income') periodIncome += t.amount;
        if (t.type === 'expense') {
          periodExpenses += t.amount;
          
          if (!categoryTotals[t.category]) categoryTotals[t.category] = 0;
          categoryTotals[t.category] += t.amount;
        }

        const dateStr = tDate.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
        if (!dailyTotals[dateStr]) dailyTotals[dateStr] = { name: dateStr, expenses: 0, income: 0, rawDate: tDate };
        
        if (t.type === 'expense') dailyTotals[dateStr].expenses += t.amount;
        if (t.type === 'income') dailyTotals[dateStr].income += t.amount;
      }
    });

    const balance = allTimeIncome - allTimeExpenses;
    
    // Sort Area Chart Data chronologically instead of randomly
    const formattedChartData = Object.values(dailyTotals).sort((a, b) => a.rawDate - b.rawDate);

    // Format Pie Chart Data
    const formattedPieData = Object.keys(categoryTotals).map(key => ({
      name: key,
      value: categoryTotals[key]
    })).sort((a, b) => b.value - a.value);

    return {
      totalBalance: balance,
      monthlyIncome: periodIncome,
      monthlyExpenses: periodExpenses,
      chartData: formattedChartData,
      pieData: formattedPieData,
      monthsActive: Object.keys(dailyTotals).length > 30 ? Math.ceil(Object.keys(dailyTotals).length / 30) : 1
    };
  }, [transactions, filterType, customStartDate, customEndDate]);

  // Smart Insight Logic (Dynamic Progress-based)
  // Let's pick the goal with the highest progress
  const sortedGoals = [...(savingsGoals || [])].sort((a, b) => {
    const progA = a.currentSaved / a.targetAmount;
    const progB = b.currentSaved / b.targetAmount;
    // Push fully completed goals to back so we always focus on active ones first, unless all are completed
    if (progA >= 1 && progB < 1) return 1;
    if (progB >= 1 && progA < 1) return -1;
    return progB - progA; 
  });
  
  const insightGoal = sortedGoals[0];
  
  let insightMessage = null;
  if (insightGoal) {
    const progress = (insightGoal.currentSaved / insightGoal.targetAmount) * 100;
    const remaining = insightGoal.targetAmount - insightGoal.currentSaved;
    
    if (progress >= 100) {
      insightMessage = <p style={{ margin: '0.5rem 0 0 0', color: 'var(--text-primary)', lineHeight: 1.5 }}>🎉 <strong>Amazing job!</strong> You've successfully reached your <strong>{insightGoal.emoji} {insightGoal.title}</strong> goal of <strong>₹{formatRupees(insightGoal.targetAmount)}</strong>!</p>;
    } else if (progress >= 80) {
      insightMessage = <p style={{ margin: '0.5rem 0 0 0', color: 'var(--text-primary)', lineHeight: 1.5 }}>🔥 <strong>So close!</strong> You are only <strong>₹{formatRupees(remaining)}</strong> away from reaching your <strong>{insightGoal.emoji} {insightGoal.title}</strong> goal! Keep it up!</p>;
    } else if (progress >= 50) {
      insightMessage = <p style={{ margin: '0.5rem 0 0 0', color: 'var(--text-primary)', lineHeight: 1.5 }}>⭐ <strong>Great progress!</strong> You've passed the halfway mark for your <strong>{insightGoal.emoji} {insightGoal.title}</strong> goal. You've actively saved <strong>₹{formatRupees(insightGoal.currentSaved)}</strong> so far!</p>;
    } else if (progress > 0) {
      insightMessage = <p style={{ margin: '0.5rem 0 0 0', color: 'var(--text-primary)', lineHeight: 1.5 }}>🌱 <strong>You've started your journey!</strong> You have successfully added <strong>₹{formatRupees(insightGoal.currentSaved)}</strong> towards your <strong>{insightGoal.emoji} {insightGoal.title}</strong> goal. Consistency is key!</p>;
    } else {
      insightMessage = <p style={{ margin: '0.5rem 0 0 0', color: 'var(--text-primary)', lineHeight: 1.5 }}>🎯 <strong>Time to start saving!</strong> Allocate some of your balance to your <strong>{insightGoal.emoji} {insightGoal.title}</strong> goal to hit that <strong>₹{formatRupees(insightGoal.targetAmount)}</strong> target.</p>;
    }
  }

  return (
    <div>
      {/* Smart Predictive Insight Panel */}
      {insightGoal && (
        <div className="glass" style={{ marginBottom: '1.5rem', background: 'linear-gradient(90deg, rgba(139, 92, 246, 0.15) 0%, rgba(139, 92, 246, 0.05) 100%)', borderLeft: '4px solid var(--accent-primary)', padding: '1rem 1.5rem' }}>
          <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '1.1rem', color: 'var(--accent-primary)' }}>
            🧠 Smart Insight
          </h3>
          {insightMessage}
        </div>
      )}
      {/* Date Filter Controls */}
      <div className="glass" style={{ marginBottom: '1.5rem', padding: '1rem 1.5rem', display: 'flex', alignItems: 'center', gap: '1.5rem', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <Calendar size={20} color="var(--accent-primary)" />
          <span style={{ fontWeight: 500 }}>Select Range:</span>
          <select 
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="input-field"
            style={{ padding: '0.4rem 0.75rem', width: 'auto', cursor: 'pointer' }}
          >
            <option value="last-month">Last Month (30 Days)</option>
            <option value="all-time">All Time</option>
            <option value="custom">Custom Date Range</option>
          </select>
        </div>

        {filterType === 'custom' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span className="text-muted" style={{ fontSize: '0.9rem' }}>From:</span>
              <input 
                type="date" 
                value={customStartDate}
                onChange={(e) => setCustomStartDate(e.target.value)}
                className="input-field"
                style={{ padding: '0.4rem 0.75rem', width: 'auto', cursor: 'pointer' }}
              />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span className="text-muted" style={{ fontSize: '0.9rem' }}>To:</span>
              <input 
                type="date" 
                value={customEndDate}
                onChange={(e) => setCustomEndDate(e.target.value)}
                className="input-field"
                style={{ padding: '0.4rem 0.75rem', width: 'auto', cursor: 'pointer' }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Stat Cards */}
      <div className="card-grid">
        <div className="glass stat-card">
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span className="stat-card-title">Total Balance</span>
            <IndianRupee size={20} color="var(--accent-primary)" />
          </div>
          <span className="stat-card-value">₹{formatRupees(totalBalance)}</span>
          <span className="text-muted" style={{ fontSize: '0.85rem' }}>Current balance based on records</span>
        </div>
        
        <div className="glass stat-card">
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span className="stat-card-title">Total Income</span>
            <TrendingUp size={20} color="var(--success)" />
          </div>
          <span className="stat-card-value" style={{ color: 'var(--success)' }}>₹{formatRupees(monthlyIncome)}</span>
          <span className="text-muted" style={{ fontSize: '0.85rem' }}>All recorded income</span>
        </div>

        <div className="glass stat-card">
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span className="stat-card-title">Total Expenses</span>
            <TrendingDown size={20} color="var(--danger)" />
          </div>
          <span className="stat-card-value" style={{ color: 'var(--danger)' }}>₹{formatRupees(monthlyExpenses)}</span>
          <span className="text-muted" style={{ fontSize: '0.85rem' }}>All recorded expenses</span>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 2fr) minmax(0, 1fr)', gap: '1.5rem', alignItems: 'start' }}>
        
        {/* Main Chart */}
        <div className="glass" style={{ padding: '1.5rem' }}>
          <h3 className="heading-md" style={{ marginBottom: '1.5rem' }}>Income & Expense History</h3>
          
          {chartData.length === 0 ? (
            <div style={{ height: '300px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <p className="text-muted">No transactions to display yet. Add some!</p>
            </div>
          ) : (
            <div style={{ height: '300px', width: '100%' }}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 10, right: 10, left: 20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorExpense" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--danger)" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="var(--danger)" stopOpacity={0}/>
                    </linearGradient>
                    <linearGradient id="colorIncome" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--success)" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="var(--success)" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" vertical={false} />
                  <XAxis dataKey="name" stroke="var(--text-secondary)" tick={{ fill: 'var(--text-secondary)' }} axisLine={false} tickLine={false} />
                  
                  {/* Provide width to prevent squishing zeroes and using Rupee formatting */}
                  <YAxis 
                     stroke="var(--text-secondary)" 
                     tick={{ fill: 'var(--text-secondary)', fontSize: 12 }} 
                     axisLine={false} 
                     tickLine={false}
                     width={80}
                     tickFormatter={(value) => `₹${value.toLocaleString('en-IN')}`}
                  />
                  
                  <Tooltip 
                    contentStyle={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '8px' }}
                    itemStyle={{ color: 'var(--text-primary)' }}
                    formatter={(value) => [`₹${value.toLocaleString('en-IN')}`, '']}
                  />
                  <Area type="monotone" dataKey="expenses" stroke="var(--danger)" strokeWidth={3} fillOpacity={1} fill="url(#colorExpense)" name="Expenses" />
                  <Area type="monotone" dataKey="income" stroke="var(--success)" strokeWidth={3} fillOpacity={1} fill="url(#colorIncome)" name="Income" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Breakdown Chart */}
        <div className="glass" style={{ padding: '1.5rem' }}>
          <h3 className="heading-md" style={{ marginBottom: '1.5rem' }}>Expense Breakdown</h3>
          
          {pieData.length === 0 ? (
            <div style={{ height: '250px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <p className="text-muted">No expense data</p>
            </div>
          ) : (
            <>
              <div style={{ height: '250px', width: '100%' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieData}
                      innerRadius={60}
                      outerRadius={80}
                      paddingAngle={5}
                      dataKey="value"
                      stroke="none"
                    >
                      {pieData.map((entry, index) => (
                         <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip 
                      contentStyle={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '8px' }}
                      itemStyle={{ color: 'var(--text-primary)' }}
                      formatter={(value) => [`₹${value.toLocaleString('en-IN')}`, 'Value']}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: '1rem' }}>
                {pieData.map((entry, index) => (
                  <div key={entry.name} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <div style={{ width: '12px', height: '12px', borderRadius: '50%', backgroundColor: COLORS[index % COLORS.length] }}></div>
                      <span className="text-muted" style={{ fontSize: '0.9rem' }}>{entry.name}</span>
                    </div>
                    <span style={{ fontWeight: 500 }}>₹{formatRupees(entry.value)}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
