import { useState, useContext } from 'react';
import { BudgetContext } from '../context/BudgetContext';
import { PiggyBank, PlusCircle, Trash2, ArrowUpCircle } from 'lucide-react';

const Savings = () => {
  const { savingsGoals, addSavingsGoal, addFundsToGoal, deleteSavingsGoal } = useContext(BudgetContext);

  const [isAddingGoal, setIsAddingGoal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newAmount, setNewAmount] = useState('');
  const [newEmoji, setNewEmoji] = useState('💰');
  
  const [fundGoalId, setFundGoalId] = useState(null);
  const [fundAmount, setFundAmount] = useState('');

  const handleAddGoal = (e) => {
    e.preventDefault();
    if (!newTitle || !newAmount) return;
    addSavingsGoal({ title: newTitle, targetAmount: parseFloat(newAmount), emoji: newEmoji });
    setNewTitle(''); setNewAmount(''); setNewEmoji('💰'); setIsAddingGoal(false);
  };

  const handleAddFunds = (e, id) => {
    e.preventDefault();
    if (!fundAmount) return;
    addFundsToGoal(id, parseFloat(fundAmount));
    setFundGoalId(null);
    setFundAmount('');
  };

  // Quick Emoji picker options
  const emojis = ['💰', '🚗', '🏖️', '🏠', '💍', '🎓', '🏥', '🚀'];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem', paddingBottom: '2rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2 className="heading-lg" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <PiggyBank size={32} color="var(--accent-primary)" />
          Smart Savings Goals
        </h2>
        <button className="btn btn-primary" onClick={() => setIsAddingGoal(!isAddingGoal)} style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
          <PlusCircle size={20} /> Create New Goal
        </button>
      </div>

      {isAddingGoal && (
        <form onSubmit={handleAddGoal} className="glass-panel" style={{ animation: 'fadeIn 0.3s ease-out' }}>
          <h3 className="heading-md" style={{ marginTop: 0 }}>Define a Milstone</h3>
          <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
            <div className="input-group" style={{ flex: 1, minWidth: '200px' }}>
              <label className="input-label">Goal Name</label>
              <input type="text" className="input-field" value={newTitle} onChange={e => setNewTitle(e.target.value)} placeholder="e.g. Dream Vacation..." required />
            </div>
            <div className="input-group" style={{ flex: 1, minWidth: '150px' }}>
              <label className="input-label">Target Amount (₹)</label>
              <input type="number" className="input-field" value={newAmount} onChange={e => setNewAmount(e.target.value)} placeholder="50000" min="1" required />
            </div>
            <div className="input-group" style={{ minWidth: '100px' }}>
              <label className="input-label">Icon</label>
              <select className="input-field" value={newEmoji} onChange={e => setNewEmoji(e.target.value)} style={{ background: 'var(--bg-dark)' }}>
                {emojis.map(e => <option key={e} value={e}>{e}</option>)}
              </select>
            </div>
            <button type="submit" className="btn btn-primary" style={{ padding: '0.9rem' }}>Save Goal</button>
          </div>
        </form>
      )}

      {savingsGoals.length === 0 && !isAddingGoal && (
        <div style={{ textAlign: 'center', padding: '4rem 1rem', opacity: 0.7 }}>
          <PiggyBank size={64} style={{ marginBottom: '1rem', color: 'var(--text-secondary)' }} />
          <h3>No goals set yet!</h3>
          <p>Create a savings goal to activate Smart Predictions.</p>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '1.5rem' }}>
        {savingsGoals.map(goal => {
          const progress = Math.min((goal.currentSaved / goal.targetAmount) * 100, 100);
          const isComplete = progress >= 100;

          return (
            <div key={goal.id} className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', position: 'relative', overflow: 'hidden' }}>
              
              {isComplete && <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '4px', background: 'var(--success)', zIndex: 10 }} />}

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <span style={{ fontSize: '2.5rem', display: 'block', marginBottom: '0.5rem' }}>{goal.emoji}</span>
                  <h3 style={{ margin: 0, fontSize: '1.25rem', color: isComplete ? 'var(--success)' : 'var(--text-primary)' }}>{goal.title}</h3>
                </div>
                <button 
                  onClick={() => deleteSavingsGoal(goal.id)}
                  style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}
                  title="Delete Goal"
                >
                  <Trash2 size={20} />
                </button>
              </div>

              {/* Massive Circular / Bar Progress Display */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                  <span className="text-muted">₹{goal.currentSaved.toLocaleString()}</span>
                  <span style={{ fontWeight: 'bold' }}>₹{goal.targetAmount.toLocaleString()}</span>
                </div>
                
                <div style={{ width: '100%', height: '16px', background: 'var(--bg-dark)', borderRadius: '8px', overflow: 'hidden' }}>
                  <div style={{ 
                    height: '100%', 
                    width: `${progress}%`, 
                    background: isComplete ? 'var(--success)' : 'linear-gradient(90deg, var(--accent-primary), var(--accent-secondary))',
                    transition: 'width 0.5s ease-out',
                    boxShadow: isComplete ? '0 0 10px rgba(16, 185, 129, 0.5)' : 'none'
                  }} />
                </div>
                <div style={{ marginTop: '0.5rem', fontSize: '0.85rem', color: isComplete ? 'var(--success)' : 'var(--text-secondary)', textAlign: 'right' }}>
                  {progress.toFixed(1)}% Completed
                </div>
              </div>

              {/* Quick Fund Option */}
              {!isComplete && (
                <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '1rem' }}>
                  {fundGoalId === goal.id ? (
                    <form onSubmit={(e) => handleAddFunds(e, goal.id)} style={{ display: 'flex', gap: '0.5rem' }}>
                      <input 
                        type="number" className="input-field" autoFocus
                        value={fundAmount} onChange={e => setFundAmount(e.target.value)} 
                        placeholder="Amount to add..." style={{ margin: 0, flex: 1 }} min="1" required 
                      />
                      <button type="submit" className="btn btn-secondary" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <ArrowUpCircle size={20} color="var(--success)" />
                      </button>
                      <button type="button" className="btn" onClick={() => setFundGoalId(null)}>Cancel</button>
                    </form>
                  ) : (
                    <button 
                      className="btn" 
                      onClick={() => setFundGoalId(goal.id)}
                      style={{ width: '100%', background: 'rgba(139, 92, 246, 0.1)', color: 'var(--accent-primary)' }}
                    >
                      + Allocate Funds
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default Savings;
