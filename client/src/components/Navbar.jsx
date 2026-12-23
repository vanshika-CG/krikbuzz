import { useEffect, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import {
  Activity,
  Trophy,
  ShieldCheck,
  LogOut,
  ChevronDown,
  Menu,
  X,
  User,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { healthApi } from "../services/api";

export default function Navbar() {
  const { user, isAuthenticated, isAdmin, openAuthModal, logout } = useAuth();
  const [serverOnline, setServerOnline] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    const check = async () => {
      try {
        await healthApi();
        if (active) setServerOnline(true);
      } catch {
        if (active) setServerOnline(false);
      }
    };
    check();
    const timer = setInterval(check, 20000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  const navLinkClass = ({ isActive }) =>
    `flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
      isActive
        ? "bg-emerald-500/15 text-emerald-300"
        : "text-slate-300 hover:bg-slate-800/70 hover:text-white"
    }`;

  const handleLogout = () => {
    logout();
    setDropdownOpen(false);
    setMenuOpen(false);
    navigate("/");
  };

  return (
    <header className="sticky top-0 z-50 border-b border-slate-800/80 bg-[#060b14]/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        {/* Brand */}
        <Link
          to="/"
          className="flex shrink-0 items-center gap-2.5 font-display text-xl font-bold tracking-tight"
        >
          <span className="relative flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-teal-600 text-slate-950 shadow-lg shadow-emerald-500/20">
            <Activity size={18} strokeWidth={2.5} />
          </span>
          <span>
            KRIK<span className="text-emerald-400">BUZZ</span>
            <span className="ml-1.5 hidden rounded bg-emerald-500/15 px-1.5 py-0.5 align-middle font-mono text-[10px] font-bold tracking-wider text-emerald-300 sm:inline-block">
              LIVE
            </span>
          </span>
        </Link>

        {/* Desktop Links */}
        <nav className="hidden items-center gap-1 md:flex">
          <NavLink to="/" end className={navLinkClass}>
            <Activity size={15} />
            Matches
          </NavLink>
          <NavLink to="/leaderboard" className={navLinkClass}>
            <Trophy size={15} />
            Leaderboard
          </NavLink>
          {isAdmin && (
            <NavLink to="/admin" className={navLinkClass}>
              <ShieldCheck size={15} />
              Admin Studio
            </NavLink>
          )}
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-3">
          {/* Backend Status Pill */}
          <div
            className="hidden items-center gap-1.5 rounded-full border border-slate-800 bg-slate-900/70 px-2.5 py-1 text-[11px] font-medium sm:flex"
            title="Backend API health status"
          >
            <span
              className={`h-2 w-2 rounded-full ${
                serverOnline === true
                  ? "bg-emerald-400 shadow-[0_0_8px_#34d399]"
                  : serverOnline === false
                  ? "bg-rose-500"
                  : "bg-amber-400"
              }`}
            />
            <span className="text-slate-300">
              {serverOnline === true
                ? "API Online"
                : serverOnline === false
                ? "API Offline"
                : "Checking"}
            </span>
          </div>

          {isAuthenticated ? (
            <div className="relative">
              <button
                type="button"
                onClick={() => setDropdownOpen((v) => !v)}
                className="flex items-center gap-2 rounded-xl border border-slate-700/80 bg-slate-900/80 py-1.5 pr-2.5 pl-2 text-sm transition hover:border-emerald-500/40"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-emerald-500 to-teal-600 text-xs font-bold text-slate-950">
                  {(user?.name || "U").slice(0, 1).toUpperCase()}
                </span>
                <span className="hidden max-w-[110px] truncate font-medium text-slate-100 sm:inline">
                  {user?.name}
                </span>
                {isAdmin && (
                  <span className="hidden rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-amber-300 sm:inline">
                    ADMIN
                  </span>
                )}
                <ChevronDown size={14} className="text-slate-400" />
              </button>

              {dropdownOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setDropdownOpen(false)}
                  />
                  <div className="animate-fade-up absolute right-0 z-50 mt-2 w-56 overflow-hidden rounded-xl border border-slate-700/80 bg-[#0f182a] shadow-2xl">
                    <div className="border-b border-slate-800 px-4 py-3">
                      <p className="truncate text-sm font-semibold text-white">
                        {user?.name}
                      </p>
                      <p className="truncate text-xs text-slate-400">
                        {user?.email}
                      </p>
                      <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-slate-800 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                        {isAdmin ? <ShieldCheck size={11} /> : <User size={11} />}
                        {user?.role || "fan"}
                      </span>
                    </div>
                    <div className="p-1.5">
                      {isAdmin && (
                        <Link
                          to="/admin"
                          onClick={() => setDropdownOpen(false)}
                          className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-200 transition hover:bg-slate-800"
                        >
                          <ShieldCheck size={15} className="text-amber-400" />
                          Admin Studio
                        </Link>
                      )}
                      <Link
                        to="/leaderboard"
                        onClick={() => setDropdownOpen(false)}
                        className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-200 transition hover:bg-slate-800"
                      >
                        <Trophy size={15} className="text-emerald-400" />
                        Leaderboard
                      </Link>
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-rose-300 transition hover:bg-rose-500/10"
                      >
                        <LogOut size={15} />
                        Sign Out
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          ) : (
            <div className="hidden items-center gap-2 sm:flex">
              <button
                type="button"
                onClick={() => openAuthModal("login")}
                className="rounded-xl px-3.5 py-2 text-sm font-semibold text-slate-200 transition hover:bg-slate-800/80 hover:text-white"
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => openAuthModal("signup")}
                className="rounded-xl bg-emerald-500 px-4 py-2 text-sm font-bold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400"
              >
                Join Free
              </button>
            </div>
          )}

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            className="rounded-lg border border-slate-800 p-2 text-slate-300 md:hidden"
            aria-label="Toggle navigation menu"
          >
            {menuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {menuOpen && (
        <div className="border-t border-slate-800/80 bg-[#080f1d] px-4 py-3 md:hidden">
          <div className="flex flex-col gap-1">
            <NavLink
              to="/"
              end
              onClick={() => setMenuOpen(false)}
              className={navLinkClass}
            >
              <Activity size={15} />
              Matches
            </NavLink>
            <NavLink
              to="/leaderboard"
              onClick={() => setMenuOpen(false)}
              className={navLinkClass}
            >
              <Trophy size={15} />
              Leaderboard
            </NavLink>
            {isAdmin && (
              <NavLink
                to="/admin"
                onClick={() => setMenuOpen(false)}
                className={navLinkClass}
              >
                <ShieldCheck size={15} />
                Admin Studio
              </NavLink>
            )}
          </div>
          {!isAuthenticated && (
            <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-800 pt-3">
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  openAuthModal("login");
                }}
                className="rounded-xl border border-slate-700 py-2 text-sm font-semibold text-slate-200"
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  openAuthModal("signup");
                }}
                className="rounded-xl bg-emerald-500 py-2 text-sm font-bold text-slate-950"
              >
                Join Free
              </button>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
