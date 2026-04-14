import React, { createContext, useState, useEffect } from 'react';
import { useAuth } from './AuthContext';

export const BudgetContext = createContext();

export const BudgetProvider = ({ children }) => {
  const { currentUser } = useAuth();
  
  // Create a dynamic prefix based on the logged in email
  const prefix = currentUser ? `smartSaver_${currentUser.email}_` : 'smartSaver_anon_';

  const [transactions, setTransactions] = useState([]);
  const [budgets, setBudgets] = useState({});
  const [userProfile, setUserProfile] = useState({ name: 'User', avatar: null });
  const [savingsGoals, setSavingsGoals] = useState([]);

  // Load data whenever currentUser changes
  useEffect(() => {
    const savedT = localStorage.getItem(`${prefix}transactions`);
    setTransactions(savedT ? JSON.parse(savedT) : []);

    const savedB = localStorage.getItem(`${prefix}budgets`);
    setBudgets(savedB ? JSON.parse(savedB) : {});

    const savedP = localStorage.getItem(`${prefix}userProfile`);
    setUserProfile(savedP ? JSON.parse(savedP) : { name: currentUser?.name || 'User', avatar: null });

    const savedS = localStorage.getItem(`${prefix}savingsGoals`);
    setSavingsGoals(savedS ? JSON.parse(savedS) : []);
  }, [currentUser, prefix]);

  // Save data to namespaced localStorage whenever variables change
  useEffect(() => {
    if(!currentUser) return;
    localStorage.setItem(`${prefix}transactions`, JSON.stringify(transactions));
  }, [transactions, prefix, currentUser]);

  useEffect(() => {
    if(!currentUser) return;
    localStorage.setItem(`${prefix}budgets`, JSON.stringify(budgets));
  }, [budgets, prefix, currentUser]);

  useEffect(() => {
    if(!currentUser) return;
    localStorage.setItem(`${prefix}userProfile`, JSON.stringify(userProfile));
  }, [userProfile, prefix, currentUser]);

  useEffect(() => {
    if(!currentUser) return;
    localStorage.setItem(`${prefix}savingsGoals`, JSON.stringify(savingsGoals));
  }, [savingsGoals, prefix, currentUser]);

  const addTransaction = (transaction) => {
    const newTransaction = {
      ...transaction,
      id: Date.now().toString(),
      date: transaction.date ? new Date(transaction.date).toISOString() : new Date().toISOString()
    };
    setTransactions(prev => [newTransaction, ...prev]);
  };

  const deleteTransaction = (id) => {
    setTransactions(prev => prev.filter(t => t.id !== id));
  };

  const setBudget = (category, limit) => {
    setBudgets(prev => ({ ...prev, [category]: limit }));
  };

  const deleteBudget = (category) => {
    setBudgets(prev => {
      const newBudgets = { ...prev };
      delete newBudgets[category];
      return newBudgets;
    });
  };

  const updateUserProfile = (name, avatar) => {
    setUserProfile({ name, avatar });
  };

  const addSavingsGoal = (goal) => {
    setSavingsGoals(prev => [{ ...goal, id: Date.now().toString(), currentSaved: 0 }, ...prev]);
  };

  const addFundsToGoal = (id, amount) => {
    setSavingsGoals(prev => prev.map(g => g.id === id ? { ...g, currentSaved: g.currentSaved + parseFloat(amount) } : g));
  };

  const deleteSavingsGoal = (id) => {
    setSavingsGoals(prev => prev.filter(g => g.id !== id));
  };

  return (
    <BudgetContext.Provider value={{
      transactions, addTransaction, deleteTransaction,
      budgets, setBudget, deleteBudget,
      userProfile, updateUserProfile,
      savingsGoals, addSavingsGoal, addFundsToGoal, deleteSavingsGoal
    }}>
      {children}
    </BudgetContext.Provider>
  );
};
