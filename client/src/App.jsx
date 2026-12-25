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
    <footer className="hidden border-t border-[#72b296]/15 bg-[#04120e] py-6 md:block">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-6 text-xs text-[#7fa093]">
        <div className="flex items-center gap-2 font-display text-lg font-extrabold tracking-wide text-white uppercase italic">
          <Activity size={16} className="text-[#f2c96b]" />
          KRIK<span className="text-[#f2c96b]">BUZZ</span>
        </div>
        <div className="flex items-center gap-6">
          <Link to="/" className="transition hover:text-[#f2c96b]">
            Home
          </Link>
          <Link to="/match/demo" className="transition hover:text-[#f2c96b]">
            Live Match
          </Link>
          <Link to="/leaderboard" className="transition hover:text-[#f2c96b]">
            Leaderboard
          </Link>
          <Link to="/admin" className="transition hover:text-[#f2c96b]">
            Admin Studio
          </Link>
        </div>
        <p>© 2026 Krikbuzz Live</p>
      </div>
    </footer>
  );
}

function NotFound() {
  return (
    <main className="mx-auto max-w-md px-4 py-20 text-center">
      <p className="font-score text-8xl font-extrabold text-[#f2c96b] italic">404</p>
      <h1 className="mt-2 font-display text-3xl font-bold text-white uppercase">
        Howzat? Page Not Found
      </h1>
      <p className="mt-2 text-sm text-[#98b4a8]">
        That delivery went way outside off stump.
      </p>
      <Link
        to="/"
        className="gold-pill mt-6 inline-flex min-h-[46px] items-center rounded-full px-7 text-sm font-bold transition hover:brightness-105"
      >
        Back to Stadium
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
            <div className="flex min-h-dvh flex-col">
              <Navbar />
              <div className="flex-1 pb-24 md:pb-10">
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
