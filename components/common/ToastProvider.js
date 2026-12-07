import React, { createContext, useContext, useState, useCallback, useMemo } from 'react';
import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from 'lucide-react';

const ToastContext = createContext({
  showToast: () => {},
  success: () => {},
  error: () => {},
  warning: () => {},
  info: () => {},
});

const STYLES = {
  success: { bg: '#ecfdf5', border: '#6ee7b7', color: '#065f46', icon: CheckCircle2, iconColor: '#059669' },
  error: { bg: '#fef2f2', border: '#fca5a5', color: '#991b1b', icon: AlertCircle, iconColor: '#dc2626' },
  warning: { bg: '#fffbeb', border: '#fcd34d', color: '#92400e', icon: AlertTriangle, iconColor: '#d97706' },
  info: { bg: '#f5f3ff', border: '#c4b5fd', color: '#5b21b6', icon: Info, iconColor: '#7c3aed' },
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (message, type = 'info', duration = 3600) => {
      if (!message) return;
      const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, message: String(message), type }]);
      if (duration > 0) {
        setTimeout(() => removeToast(id), duration);
      }
    },
    [removeToast]
  );

  const api = useMemo(
    () => ({
      showToast,
      success: (msg, dur) => showToast(msg, 'success', dur),
      error: (msg, dur) => showToast(msg, 'error', dur ?? 4800),
      warning: (msg, dur) => showToast(msg, 'warning', dur ?? 4500),
      info: (msg, dur) => showToast(msg, 'info', dur),
    }),
    [showToast]
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      {toasts.length > 0 && (
        <div
          role="region"
          aria-live="polite"
          style={{
            position: 'fixed',
            bottom: '22px',
            left: '22px',
            zIndex: 9999,
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
            maxWidth: '380px',
            width: 'calc(100vw - 32px)',
            pointerEvents: 'none',
          }}
        >
          {toasts.map((t) => {
            const meta = STYLES[t.type] || STYLES.info;
            const Icon = meta.icon;
            return (
              <div
                key={t.id}
                style={{
                  pointerEvents: 'auto',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  padding: '12px 14px',
                  borderRadius: '14px',
                  background: meta.bg,
                  border: `1.5px solid ${meta.border}`,
                  color: meta.color,
                  boxShadow: '0 12px 28px rgba(15, 23, 42, 0.14)',
                  fontWeight: 700,
                  fontSize: '0.86rem',
                  lineHeight: 1.5,
                  direction: 'rtl',
                }}
              >
                <Icon size={18} color={meta.iconColor} style={{ flexShrink: 0 }} />
                <span style={{ flex: 1 }}>{t.message}</span>
                <button
                  type="button"
                  onClick={() => removeToast(t.id)}
                  style={{ background: 'transparent', border: 'none', color: meta.color, opacity: 0.7, cursor: 'pointer', padding: '2px', display: 'flex' }}
                >
                  <X size={15} />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
