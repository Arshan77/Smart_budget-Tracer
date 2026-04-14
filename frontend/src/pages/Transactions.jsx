import { useState, useContext } from 'react';
import { BudgetContext } from '../context/BudgetContext';
import { Plus, Trash2, ArrowDownCircle, ArrowUpCircle, AlertTriangle } from 'lucide-react';

const Transactions = () => {
  const { transactions, addTransaction, deleteTransaction } = useContext(BudgetContext);
  
  const todayDate = new Date().toISOString().split('T')[0];
  
  const incomeCategories = ['💰 Salary', '📈 Investment', '💼 Business', '🎁 Gift', '📝 Other Income'];
  const expenseCategories = ['🍔 Food', '🏠 Housing', '🚗 Transport', '🎉 Entertainment', '💡 Utilities', '📦 General', '📝 Other'];
  const paymentMethods = ['UPI', 'Cash', 'Card'];

  const [incomeData, setIncomeData] = useState({ title: '', amount: '', category: incomeCategories[0], date: todayDate, paymentMethod: 'UPI' });
  const [expenseData, setExpenseData] = useState({ title: '', amount: '', category: expenseCategories[0], date: todayDate, paymentMethod: 'UPI' });
  
  // Custom Modal State
  const [deleteModal, setDeleteModal] = useState({ show: false, id: null });

  const handleAddIncome = (e) => {
    e.preventDefault();
    if (!incomeData.title || !incomeData.amount || !incomeData.date) return;
    addTransaction({
      title: incomeData.title,
      amount: parseFloat(incomeData.amount),
      type: 'income',
      category: incomeData.category,
      date: incomeData.date,
      paymentMethod: incomeData.paymentMethod
    });
    setIncomeData({ title: '', amount: '', category: incomeCategories[0], date: todayDate, paymentMethod: 'UPI' });
  };

  const handleAddExpense = (e) => {
    e.preventDefault();
    if (!expenseData.title || !expenseData.amount || !expenseData.date) return;
    addTransaction({
      title: expenseData.title,
      amount: parseFloat(expenseData.amount),
      type: 'expense',
      category: expenseData.category,
      date: expenseData.date,
      paymentMethod: expenseData.paymentMethod
    });
    setExpenseData({ title: '', amount: '', category: expenseCategories[0], date: todayDate, paymentMethod: 'UPI' });
  };

  const confirmDelete = () => {
    if (deleteModal.id) {
      deleteTransaction(deleteModal.id);
    }
    setDeleteModal({ show: false, id: null });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', position: 'relative' }}>
      
      {/* Custom Delete Confirmation Modal */}
      {deleteModal.show && (
        <div className="modal-overlay">
          <div className="glass-panel" style={{ padding: '2rem', maxWidth: '400px', width: '90%', textAlign: 'center' }}>
            <AlertTriangle size={48} color="var(--danger)" style={{ margin: '0 auto 1rem auto' }} />
            <h3 className="heading-md" style={{ margin: '0 0 0.5rem 0' }}>Delete Transaction?</h3>
            <p className="text-muted" style={{ marginBottom: '1.5rem' }}>This action cannot be undone. Are you sure you want to remove this record from your history?</p>
            <div style={{ display: 'flex', gap: '1rem' }}>
              <button className="btn btn-secondary" style={{ flex: 1 }} onClick={() => setDeleteModal({ show: false, id: null })}>Cancel</button>
              <button className="btn" style={{ flex: 1, background: 'var(--danger)', color: 'white' }} onClick={confirmDelete}>Yes, Delete</button>
            </div>
          </div>
        </div>
      )}

      {/* Forms Row (Income Left, Expense Right) */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(350px, 1fr))', gap: '1.5rem', alignItems: 'start' }}>
        
        {/* === Add Income Section === */}
        <div className="glass" style={{ padding: '1.5rem', borderTop: '4px solid var(--success)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.5rem' }}>
            <ArrowUpCircle color="var(--success)" size={24} />
            <h3 className="heading-md" style={{ margin: 0 }}>Add Income</h3>
          </div>
          <form onSubmit={handleAddIncome}>
            <div className="input-group">
              <label className="input-label">Title</label>
              <input type="text" value={incomeData.title} onChange={e => setIncomeData({...incomeData, title: e.target.value})} className="input-field" placeholder="E.g., Monthly Salary" required />
            </div>
            <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
              <div className="input-group" style={{ flex: '1 1 120px' }}>
                <label className="input-label">Amount (₹)</label>
                <input type="number" step="0.01" value={incomeData.amount} onChange={e => setIncomeData({...incomeData, amount: e.target.value})} className="input-field" placeholder="0.00" required />
              </div>
              <div className="input-group" style={{ flex: '1 1 120px' }}>
                <label className="input-label">Date</label>
                <input type="date" value={incomeData.date} onChange={e => setIncomeData({...incomeData, date: e.target.value})} className="input-field" required />
              </div>
              <div className="input-group" style={{ flex: '1 1 120px' }}>
                <label className="input-label">Category</label>
                <select value={incomeData.category} onChange={e => setIncomeData({...incomeData, category: e.target.value})} className="input-field">
                  {incomeCategories.map(cat => <option key={cat} value={cat} style={{ background: 'var(--bg-dark)' }}>{cat}</option>)}
                </select>
              </div>
              <div className="input-group" style={{ flex: '1 1 120px' }}>
                <label className="input-label">Payment Mode</label>
                <select value={incomeData.paymentMethod} onChange={e => setIncomeData({...incomeData, paymentMethod: e.target.value})} className="input-field">
                  {paymentMethods.map(method => <option key={method} value={method} style={{ background: 'var(--bg-dark)' }}>{method}</option>)}
                </select>
              </div>
            </div>
            <button type="submit" className="btn" style={{ width: '100%', background: 'rgba(16, 185, 129, 0.2)', color: 'var(--success)', border: '1px solid var(--success)', marginTop: '0.5rem' }}>
              <Plus size={18} style={{ marginRight: '0.5rem' }} /> Add Income
            </button>
          </form>
        </div>

        {/* === Add Expense Section === */}
        <div className="glass" style={{ padding: '1.5rem', borderTop: '4px solid var(--danger)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.5rem' }}>
            <ArrowDownCircle color="var(--danger)" size={24} />
            <h3 className="heading-md" style={{ margin: 0 }}>Add Expense</h3>
          </div>
          <form onSubmit={handleAddExpense}>
            <div className="input-group">
              <label className="input-label">Title</label>
              <input type="text" value={expenseData.title} onChange={e => setExpenseData({...expenseData, title: e.target.value})} className="input-field" placeholder="E.g., Groceries" required />
            </div>
            <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
              <div className="input-group" style={{ flex: '1 1 120px' }}>
                <label className="input-label">Amount (₹)</label>
                <input type="number" step="0.01" value={expenseData.amount} onChange={e => setExpenseData({...expenseData, amount: e.target.value})} className="input-field" placeholder="0.00" required />
              </div>
              <div className="input-group" style={{ flex: '1 1 120px' }}>
                <label className="input-label">Date</label>
                <input type="date" value={expenseData.date} onChange={e => setExpenseData({...expenseData, date: e.target.value})} className="input-field" required />
              </div>
              <div className="input-group" style={{ flex: '1 1 120px' }}>
                <label className="input-label">Category</label>
                <select value={expenseData.category} onChange={e => setExpenseData({...expenseData, category: e.target.value})} className="input-field">
                  {expenseCategories.map(cat => <option key={cat} value={cat} style={{ background: 'var(--bg-dark)' }}>{cat}</option>)}
                </select>
              </div>
              <div className="input-group" style={{ flex: '1 1 120px' }}>
                <label className="input-label">Payment Mode</label>
                <select value={expenseData.paymentMethod} onChange={e => setExpenseData({...expenseData, paymentMethod: e.target.value})} className="input-field">
                  {paymentMethods.map(method => <option key={method} value={method} style={{ background: 'var(--bg-dark)' }}>{method}</option>)}
                </select>
              </div>
            </div>
            <button type="submit" className="btn" style={{ width: '100%', background: 'rgba(239, 68, 68, 0.2)', color: 'var(--danger)', border: '1px solid var(--danger)', marginTop: '0.5rem' }}>
              <Plus size={18} style={{ marginRight: '0.5rem' }} /> Add Expense
            </button>
          </form>
        </div>

      </div>

      {/* Transactions List Below */}
      <div className="glass" style={{ padding: '1.5rem' }}>
        <h3 className="heading-md">Recent Transactions</h3>
        
        {transactions.length === 0 ? (
          <p className="text-muted" style={{ textAlign: 'center', margin: '2rem 0' }}>No transactions recorded yet. Add some to see your charts!</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '1.5rem' }}>
            {transactions.map(t => (
              <div key={t.id} style={{ 
                display: 'flex', justifyContent: 'space-between', alignItems: 'center', 
                padding: '1rem', background: 'var(--list-item-bg)', borderRadius: '8px',
                border: '1px solid var(--border-color)',
                transition: 'background 0.3s ease'
              }}>
                <div>
                  <h4 style={{ margin: '0 0 0.25rem 0' }}>{t.title}</h4>
                  <div style={{ display: 'flex', gap: '1rem', fontSize: '0.85rem', alignItems: 'center' }} className="text-muted">
                    <span>{t.category}</span>
                    <span>{new Date(t.date).toLocaleDateString()}</span>
                    {t.paymentMethod && (
                      <span style={{ background: 'var(--bg-dark)', padding: '2px 8px', borderRadius: '12px', fontSize: '0.75rem', border: '1px solid var(--border-color)' }}>
                        {t.paymentMethod}
                      </span>
                    )}
                  </div>
                </div>
                
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                  <span style={{ 
                    fontWeight: 600, 
                    color: t.type === 'income' ? 'var(--success)' : 'var(--danger)' 
                  }}>
                    {t.type === 'income' ? '+' : '-'}₹{t.amount.toLocaleString('en-IN', {minimumFractionDigits: 2, maximumFractionDigits: 2})}
                  </span>
                  <button 
                    onClick={() => setDeleteModal({ show: true, id: t.id })} 
                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)' }}
                    title="Delete"
                  >
                    <Trash2 size={18} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

    </div>
  );
}

export default Transactions;
