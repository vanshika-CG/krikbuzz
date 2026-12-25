import { useEffect, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  Activity,
  Home as HomeIcon,
  BarChart3,
  Radio,
  CalendarDays,
  ShieldCheck,
  LogOut,
  ChevronDown,
  User,
  Trophy,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { healthApi } from "../services/api";

export default function Navbar() {
  const { user, isAuthenticated, isAdmin, openAuthModal, logout } = useAuth();
  const [serverOnline, setServerOnline] = useState(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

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

  const desktopLink = ({ isActive }) =>
    `flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold transition ${
      isActive
        ? "bg-white text-[#061a14] shadow-md"
        : "text-[#c4d8cf] hover:bg-[#103227] hover:text-white"
    }`;

  const handleLogout = () => {
    logout();
    setDropdownOpen(false);
    navigate("/");
  };

  const isHome = location.pathname === "/";
  const isBoard = location.pathname === "/leaderboard";
  const isMatch = location.pathname.startsWith("/match/");
  const isAdminRoute = location.pathname === "/admin";

  return (
    <>
      {/* Desktop & Tablet Top Bar (kept sleek & hidden on mobile Home for full-bleed hero look) */}
      <header
        className={`glass-forest sticky top-0 z-50 border-b border-[#72b296]/15 ${
          isHome ? "hidden md:block" : "block"
        }`}
      >
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 sm:h-16 sm:px-6">
          <Link
            to="/"
            className="flex shrink-0 items-center gap-2 font-display text-2xl font-extrabold tracking-wide text-white uppercase italic"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-[#f6dc93] to-[#eabf58] text-[#061a14] shadow-lg shadow-[#f2c96b]/20">
              <Activity size={17} strokeWidth={2.7} />
            </span>
            <span>
              KRIK<span className="text-[#f2c96b]">BUZZ</span>
            </span>
            <span
              className={`ml-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[9px] font-bold tracking-wider uppercase not-italic ${
                serverOnline === true
                  ? "bg-[#154535] text-[#f2c96b]"
                  : serverOnline === false
                  ? "bg-rose-500/20 text-rose-300"
                  : "bg-white/10 text-[#98b4a8]"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  serverOnline === true
                    ? "bg-[#f2c96b]"
                    : serverOnline === false
                    ? "bg-rose-400"
                    : "bg-amber-300"
                }`}
              />
              {serverOnline === false ? "OFFLINE" : "LIVE"}
            </span>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden items-center gap-1.5 md:flex" aria-label="Primary">
            <NavLink to="/" end className={desktopLink}>
              <HomeIcon size={15} />
              Home
            </NavLink>
            <NavLink to="/match/demo" className={desktopLink}>
              <Radio size={15} />
              Live Match
            </NavLink>
            <NavLink to="/leaderboard" className={desktopLink}>
              <Trophy size={15} />
              Ranks
            </NavLink>
            {isAdmin && (
              <NavLink to="/admin" className={desktopLink}>
                <ShieldCheck size={15} />
                Admin
              </NavLink>
            )}
          </nav>

          {/* Account Button */}
          <div className="flex items-center gap-2">
            {isAuthenticated ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setDropdownOpen((v) => !v)}
                  className="flex min-h-[38px] items-center gap-2 rounded-full border border-[#f2c96b]/35 bg-[#103227] py-1 pr-2.5 pl-1 text-sm transition hover:border-[#f2c96b]"
                  aria-expanded={dropdownOpen}
                  aria-label="Open account menu"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-[#f6dc93] to-[#d9a73b] text-xs font-extrabold text-[#061a14]">
                    {(user?.name || "U").slice(0, 1).toUpperCase()}
                  </span>
                  <span className="hidden max-w-[110px] truncate font-medium text-white sm:inline">
                    {user?.name}
                  </span>
                  <ChevronDown size={14} className="text-[#98b4a8]" />
                </button>

                {dropdownOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-40"
                      onClick={() => setDropdownOpen(false)}
                    />
                    <div className="animate-fade-up absolute right-0 z-50 mt-2 w-56 overflow-hidden rounded-2xl border border-[#72b296]/25 bg-[#0c261e] shadow-2xl">
                      <div className="border-b border-[#72b296]/15 px-4 py-3">
                        <p className="truncate text-sm font-semibold text-white">
                          {user?.name}
                        </p>
                        <p className="truncate text-xs text-[#98b4a8]">
                          {user?.email}
                        </p>
                        <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-[#f2c96b]/15 px-2 py-0.5 text-[10px] font-bold tracking-wider text-[#f2c96b] uppercase">
                          {isAdmin ? <ShieldCheck size={11} /> : <User size={11} />}
                          {user?.role || "fan"}
                        </span>
                      </div>
                      <div className="p-1.5">
                        {isAdmin && (
                          <Link
                            to="/admin"
                            onClick={() => setDropdownOpen(false)}
                            className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm text-[#e4efe9] transition hover:bg-[#143d30]"
                          >
                            <ShieldCheck size={15} className="text-[#f2c96b]" />
                            Admin Studio
                          </Link>
                        )}
                        <Link
                          to="/leaderboard"
                          onClick={() => setDropdownOpen(false)}
                          className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm text-[#e4efe9] transition hover:bg-[#143d30]"
                        >
                          <Trophy size={15} className="text-[#f2c96b]" />
                          Leaderboard
                        </Link>
                        <button
                          type="button"
                          onClick={handleLogout}
                          className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm text-rose-300 transition hover:bg-rose-500/15"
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
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openAuthModal("login")}
                  className="hidden min-h-[38px] rounded-full px-3.5 text-sm font-semibold text-[#c4d8cf] transition hover:bg-[#103227] hover:text-white sm:inline-flex sm:items-center"
                >
                  Log In
                </button>
                <button
                  type="button"
                  onClick={() => openAuthModal("signup")}
                  className="gold-pill inline-flex min-h-[36px] items-center rounded-full px-4 text-xs font-bold transition hover:brightness-105 sm:min-h-[38px] sm:text-sm"
                >
                  Join Free
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Signature Circular Floating Bottom Navigation Bar (Matching Reference Image) */}
      <nav
        aria-label="Mobile navigation"
        className="glass-forest pb-safe fixed inset-x-0 bottom-0 z-50 border-t border-[#72b296]/15 px-4 pt-2.5 md:hidden"
      >
        <div className="mx-auto flex max-w-sm items-center justify-between gap-2">
          <Link
            to="/"
            aria-label="Home"
            className={`flex h-12 w-12 items-center justify-center rounded-full transition active:scale-95 ${
              isHome
                ? "bg-white text-[#061a14] shadow-lg shadow-black/40"
                : "bg-[#103026] text-[#cfe0d9] hover:bg-[#164234]"
            }`}
          >
            <HomeIcon size={20} strokeWidth={2.2} />
          </Link>

          <Link
            to="/leaderboard"
            aria-label="Leaderboard & Stats"
            className={`flex h-12 w-12 items-center justify-center rounded-full transition active:scale-95 ${
              isBoard
                ? "bg-white text-[#061a14] shadow-lg shadow-black/40"
                : "bg-[#103026] text-[#cfe0d9] hover:bg-[#164234]"
            }`}
          >
            <BarChart3 size={20} strokeWidth={2.2} />
          </Link>

          <Link
            to="/match/demo"
            aria-label="Live Match"
            className={`relative flex h-12 w-12 items-center justify-center rounded-full transition active:scale-95 ${
              isMatch
                ? "bg-white text-[#061a14] shadow-lg shadow-black/40"
                : "bg-[#103026] text-[#cfe0d9] hover:bg-[#164234]"
            }`}
          >
            <Radio size={20} strokeWidth={2.2} />
            <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[#f2c96b] ring-2 ring-[#061a14]" />
          </Link>

          {isAdmin ? (
            <Link
              to="/admin"
              aria-label="Admin Studio"
              className={`flex h-12 w-12 items-center justify-center rounded-full transition active:scale-95 ${
                isAdminRoute
                  ? "bg-[#f2c96b] text-[#061a14] shadow-lg"
                  : "bg-[#103026] text-[#f2c96b] hover:bg-[#164234]"
              }`}
            >
              <ShieldCheck size={20} strokeWidth={2.2} />
            </Link>
          ) : (
            <Link
              to="/#schedule"
              aria-label="Match Schedule"
              className="flex h-12 w-12 items-center justify-center rounded-full bg-[#103026] text-[#cfe0d9] transition hover:bg-[#164234] active:scale-95"
            >
              <CalendarDays size={20} strokeWidth={2.1} />
            </Link>
          )}

          <button
            type="button"
            aria-label={isAuthenticated ? "Account" : "Sign In"}
            onClick={() =>
              isAuthenticated ? setDropdownOpen((v) => !v) : openAuthModal("login")
            }
            className={`flex h-12 w-12 items-center justify-center overflow-hidden rounded-full text-sm font-extrabold transition active:scale-95 ${
              isAuthenticated
                ? "bg-gradient-to-br from-[#f6dc93] to-[#d9a73b] text-[#061a14] ring-2 ring-[#f2c96b]/60"
                : "bg-[#103026] text-[#cfe0d9] ring-1 ring-[#72b296]/30 hover:bg-[#164234]"
            }`}
          >
            {isAuthenticated ? (
              (user?.name || "U").slice(0, 1).toUpperCase()
            ) : (
              <User size={20} strokeWidth={2.1} />
            )}
          </button>
        </div>

        {/* Mobile account sheet when tapping avatar */}
        {dropdownOpen && isAuthenticated && (
          <>
            <div
              className="fixed inset-0 z-40"
              onClick={() => setDropdownOpen(false)}
            />
            <div className="animate-sheet-up fixed right-4 bottom-20 z-50 w-60 overflow-hidden rounded-2xl border border-[#72b296]/25 bg-[#0c261e] shadow-2xl">
              <div className="border-b border-[#72b296]/15 px-4 py-3">
                <p className="truncate text-sm font-semibold text-white">
                  {user?.name}
                </p>
                <p className="truncate text-xs text-[#98b4a8]">{user?.email}</p>
              </div>
              <div className="p-1.5">
                {isAdmin && (
                  <Link
                    to="/admin"
                    onClick={() => setDropdownOpen(false)}
                    className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm text-[#e4efe9] hover:bg-[#143d30]"
                  >
                    <ShieldCheck size={15} className="text-[#f2c96b]" />
                    Admin Studio
                  </Link>
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm text-rose-300 hover:bg-rose-500/15"
                >
                  <LogOut size={15} />
                  Sign Out
                </button>
              </div>
            </div>
          </>
        )}
      </nav>
    </>
  );
}
