import { Component } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      message: error?.message || "An unexpected error occurred.",
    };
  }

  componentDidCatch(error, info) {
    console.error("UI ErrorBoundary caught:", error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="flex min-h-screen items-center justify-center bg-[#060b14] p-6 text-slate-100">
          <div className="w-full max-w-md rounded-3xl border border-rose-500/35 bg-[#0d1526] p-8 text-center shadow-2xl">
            <AlertTriangle size={36} className="mx-auto text-rose-400" />
            <h1 className="mt-4 font-display text-2xl font-bold text-white">
              Something went wrong
            </h1>
            <p className="mt-2 text-sm text-slate-400">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.assign("/")}
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-emerald-400"
            >
              <RotateCcw size={15} />
              Reload Krikbuzz Live
            </button>
          </div>
        </main>
      );
    }

    return this.props.children;
  }
}
