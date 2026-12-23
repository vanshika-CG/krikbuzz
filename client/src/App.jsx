import { BrowserRouter, Routes, Route, Link } from "react-router-dom";
import { Activity } from "lucide-react";
import { AuthProvider } from "./context/AuthContext";
import { ToastProvider } from "./context/ToastContext";
import ErrorBoundary from "./components/ErrorBoundary";
import Navbar from "./components/Navbar";
import AuthModal from "./components/AuthModal";
import Home from "./pages/Home";
import MatchDetails from "./pages/MatchDetails";
import Leaderboard from "./pages/Leaderboard";
import AdminDashboard from "./pages/AdminDashboard";

function Footer() {
  return (
    <footer className="mt-16 border-t border-slate-800/80 bg-[#060b14]/80 py-7">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 text-xs text-slate-500 sm:flex-row sm:px-6">
        <div className="flex items-center gap-2 font-display text-sm font-bold text-slate-300">
          <Activity size={15} className="text-emerald-400" />
          KRIK<span className="text-emerald-400">BUZZ</span> LIVE
        </div>
        <div className="flex items-center gap-5">
          <Link to="/" className="hover:text-emerald-300">
            Matches
          </Link>
          <Link to="/leaderboard" className="hover:text-emerald-300">
            Leaderboard
          </Link>
          <Link to="/admin" className="hover:text-emerald-300">
            Admin Studio
          </Link>
        </div>
        <p>© 2026 Krikbuzz Live · Real-Time Cricket Platform</p>
      </div>
    </footer>
  );
}

function NotFound() {
  return (
    <main className="mx-auto max-w-md px-4 py-24 text-center">
      <p className="font-score text-7xl font-bold text-emerald-400/90">404</p>
      <h1 className="mt-2 font-display text-2xl font-bold text-white">
        Howzat? Page not found.
      </h1>
      <p className="mt-2 text-sm text-slate-400">
        That delivery went way outside off stump.
      </p>
      <Link
        to="/"
        className="mt-6 inline-block rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-emerald-400"
      >
        Back to Match Hub
      </Link>
    </main>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <div className="flex min-h-screen flex-col">
              <Navbar />
              <div className="flex-1">
                <Routes>
                  <Route path="/" element={<Home />} />
                  <Route path="/match/:id" element={<MatchDetails />} />
                  <Route path="/leaderboard" element={<Leaderboard />} />
                  <Route path="/admin" element={<AdminDashboard />} />
                  <Route path="*" element={<NotFound />} />
                </Routes>
              </div>
              <Footer />
              <AuthModal />
            </div>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </ErrorBoundary>
  );
}
