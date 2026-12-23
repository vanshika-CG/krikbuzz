import { createContext, useCallback, useContext, useState } from "react";
import { CheckCircle2, AlertTriangle, Info, Flame, X } from "lucide-react";

const ToastContext = createContext(null);

const STYLES = {
  success: {
    icon: CheckCircle2,
    classes: "border-emerald-500/40 bg-[#0c1d1c]/95 text-emerald-100",
    iconClass: "text-emerald-400",
  },
  error: {
    icon: AlertTriangle,
    classes: "border-red-500/40 bg-[#221017]/95 text-red-100",
    iconClass: "text-red-400",
  },
  wicket: {
    icon: Flame,
    classes: "border-rose-500/50 bg-[#290f18]/95 text-rose-100",
    iconClass: "text-rose-400",
  },
  info: {
    icon: Info,
    classes: "border-sky-500/40 bg-[#0d1a2c]/95 text-sky-100",
    iconClass: "text-sky-400",
  },
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    (message, type = "info", duration = 3600) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
      if (duration > 0) {
        setTimeout(() => removeToast(id), duration);
      }
    },
    [removeToast]
  );

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed right-4 bottom-4 z-[80] flex w-[min(92vw,360px)] flex-col gap-2.5"
      >
        {toasts.map((toast) => {
          const cfg = STYLES[toast.type] || STYLES.info;
          const Icon = cfg.icon;
          return (
            <div
              key={toast.id}
              className={`animate-fade-up pointer-events-auto flex items-start gap-3 rounded-xl border px-4 py-3 text-sm shadow-2xl backdrop-blur-md ${cfg.classes}`}
            >
              <Icon size={18} className={`mt-0.5 shrink-0 ${cfg.iconClass}`} />
              <p className="flex-1 leading-snug font-medium">{toast.message}</p>
              <button
                type="button"
                onClick={() => removeToast(toast.id)}
                className="shrink-0 rounded p-0.5 opacity-60 transition hover:opacity-100"
                aria-label="Dismiss notification"
              >
                <X size={15} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

// oxlint-disable-next-line react/only-export-components
export const useToast = () => {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside ToastProvider");
  return ctx;
};
