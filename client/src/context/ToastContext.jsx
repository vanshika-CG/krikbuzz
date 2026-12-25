import { createContext, useCallback, useContext, useState } from "react";
import { CheckCircle2, AlertTriangle, Info, Flame, X } from "lucide-react";

const ToastContext = createContext(null);

const STYLES = {
  success: {
    icon: CheckCircle2,
    classes: "border-[#f2c96b]/45 bg-[#0c261e]/95 text-[#fff6dc]",
    iconClass: "text-[#f2c96b]",
  },
  error: {
    icon: AlertTriangle,
    classes: "border-rose-500/45 bg-[#241118]/95 text-rose-100",
    iconClass: "text-rose-400",
  },
  wicket: {
    icon: Flame,
    classes: "border-rose-400/60 bg-[#2d1019]/95 text-rose-100",
    iconClass: "text-rose-300",
  },
  info: {
    icon: Info,
    classes: "border-[#72b296]/40 bg-[#0d2d23]/95 text-[#e4efe9]",
    iconClass: "text-[#f2c96b]",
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
        className="pointer-events-none fixed right-4 bottom-24 z-[80] flex w-[min(92vw,360px)] flex-col gap-2.5 md:bottom-5"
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
