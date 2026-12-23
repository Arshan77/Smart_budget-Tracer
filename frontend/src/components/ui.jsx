// Small shared UI primitives: tiles, toast, modal, ring, empty state.
import { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import { X } from 'lucide-react';

export const Tile = ({ tone = 'forest', size, children, style, className = '' }) => (
  <span className={`tile t-${tone} ${className}`} style={{ ...(size ? { width: size, height: size, borderRadius: Math.round(size * 0.32) } : {}), ...style }}>{children}</span>
);

export function Ring({ pct = 0, size = 92, stroke = 3.6, color = 'var(--amber)', children }) {
  const p = Math.max(0, Math.min(100, pct));
  return (
    <div className="ring" style={{ width: size, height: size }}>
      <svg viewBox="0 0 36 36" width={size} height={size}>
        <circle cx="18" cy="18" r="15.9" fill="none" stroke="var(--surface-2)" strokeWidth={stroke} />
        <circle cx="18" cy="18" r="15.9" fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={`${p} ${100 - p}`} />
      </svg>
      <span>{children ?? `${Math.round(p)}%`}</span>
    </div>
  );
}

export function Empty({ icon, title, children }) {
  return (
    <div className="empty">
      <Tile tone="amber" size={54}>{icon}</Tile>
      <b>{title}</b>
      <p>{children}</p>
    </div>
  );
}

export function Modal({ title, onClose, children, maxWidth = 440 }) {
  const ref = useRef(null);
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose?.(); };
    document.addEventListener('keydown', onKey);
    ref.current?.focus();
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="modal-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose?.(); }}>
      <div className="card modal" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref} style={{ maxWidth }}>
        <div className="card-head" style={{ alignItems: 'center' }}>
          <h3>{title}</h3>
          <button className="ic-btn" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

// ---- toasts ----
const ToastContext = createContext(null);
export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const push = useCallback((message, type = 'success', ms = 4200) => {
    const id = Math.random().toString(36).slice(2);
    setItems((p) => [...p.slice(-2), { id, message, type }]);
    setTimeout(() => setItems((p) => p.filter((t) => t.id !== id)), ms);
  }, []);
  const apiToast = { success: (m) => push(m, 'success'), error: (m) => push(m, 'error', 5500), info: (m) => push(m, 'info') };
  return (
    <ToastContext.Provider value={apiToast}>
      {children}
      <div className="toast-wrap" role="status" aria-live="polite">
        {items.map((t) => <div key={t.id} className={`toast ${t.type}`}>{t.message}</div>)}
      </div>
    </ToastContext.Provider>
  );
}
export const useToast = () => useContext(ToastContext);
