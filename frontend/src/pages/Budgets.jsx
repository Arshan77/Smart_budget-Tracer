import { useState, useContext, useMemo } from 'react';
import { BudgetContext } from '../context/BudgetContext';
import { Target, AlertCircle, Trash2 } from 'lucide-react';

const Budgets = () => {
  const { transactions, budgets, setBudget, deleteBudget } = useContext(BudgetContext);
  
  const expenseCategories = ['🍔 Food', '🏠 Housing', '🚗 Transport', '🎉 Entertainment', '💡 Utilities', '📦 General', '📝 Other'];
  
  const [selectedCat, setSelectedCat] = useState(expenseCategories[0]);
  const [limitInput, setLimitInput] = useState('');

  const handleSetBudget = (e) => {
    e.preventDefault();
    if (!limitInput) return;
    setBudget(selectedCat, parseFloat(limitInput));
    setLimitInput('');
  };

  const categoryExpenses = useMemo(() => {
    const totals = {};
    transactions.forEach(t => {
      if (t.type === 'expense') {
        totals[t.category] = (totals[t.category] || 0) + t.amount;
      }
    });
    return totals;
  }, [transactions]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
      <div className="glass" style={{ padding: '1.5rem', borderTop: '4px solid var(--accent-primary)', maxWidth: '500px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.5rem' }}>
          <Target color="var(--accent-primary)" size={24} />
          <h3 className="heading-md" style={{ margin: 0 }}>Set Monthly Budget</h3>
        </div>
        <form onSubmit={handleSetBudget}>
          <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
            <div className="input-group" style={{ flex: '1 1 150px', marginBottom: '1rem' }}>
              <label className="input-label">Category</label>
              <select value={selectedCat} onChange={e => setSelectedCat(e.target.value)} className="input-field">
                {expenseCategories.map(cat => <option key={cat} value={cat} style={{ background: 'var(--bg-dark)' }}>{cat}</option>)}
              </select>
            </div>
            <div className="input-group" style={{ flex: '1 1 150px', marginBottom: '1rem' }}>
              <label className="input-label">Limit (₹)</label>
              <input type="number" step="0.01" value={limitInput} onChange={e => setLimitInput(e.target.value)} className="input-field" placeholder="e.g. 5000" required />
            </div>
          </div>
          <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>Save Budget</button>
        </form>
      </div>

      <div>
        <h3 className="heading-md" style={{ marginBottom: '1.5rem' }}>Your Budgets</h3>
        <div className="card-grid">
          {expenseCategories.map(cat => {
            const limit = budgets[cat] || 0;
            const spent = categoryExpenses[cat] || 0;
            
            // Only show categories that have a budget set or have actual expenses
            if (limit === 0 && spent === 0) return null;
            
            const percentage = limit > 0 ? Math.min((spent / limit) * 100, 100) : 100;
            const isOver = spent > limit && limit > 0;

            return (
              <div key={cat} className="glass stat-card" style={{ gap: '1rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontWeight: 600, fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    {cat}
                    {isOver && <AlertCircle size={20} color="var(--danger)" title="Over Budget!" />}
                  </span>
                  {limit > 0 && (
                     <button 
                       onClick={() => deleteBudget(cat)}
                       style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', opacity: 0.7 }}
                       title="Delete Budget"
                     >
                       <Trash2 size={16} />
                     </button>
                  )}
                </div>
                
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem', fontSize: '0.9rem' }}>
                    <span className={isOver ? 'text-primary' : 'text-muted'}>
                      Spent: <span style={{ color: isOver ? 'var(--danger)' : 'inherit' }}>₹{spent.toLocaleString('en-IN', {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span>
                    </span>
                    {limit > 0 ? (
                      <span className="text-muted">Limit: ₹{limit.toLocaleString('en-IN', {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span>
                    ) : (
                      <span className="text-muted">No Limit Set</span>
                    )}
                  </div>
                  
                  {limit > 0 && (
                    <div style={{ width: '100%', height: '8px', background: 'var(--input-bg)', borderRadius: '4px', overflow: 'hidden' }}>
                      <div style={{ 
                        height: '100%', 
                        width: `${percentage}%`, 
                        background: isOver ? 'var(--danger)' : percentage > 80 ? '#f59e0b' : 'var(--success)',
                        transition: 'width 0.3s ease, background 0.3s ease'
                      }}></div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default Budgets;
