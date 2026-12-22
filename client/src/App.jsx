
import { useEffect, useState } from "react";
import {
  Activity,
  Trophy,
  CalendarDays,
  ChevronRight,
  Radio,
  RefreshCw,
} from "lucide-react";

import {
  BrowserRouter,
  Routes,
  Route,
  useNavigate,
  Link,
} from "react-router-dom";

import api from "./services/api";
import MatchDetails from "./pages/MatchDetails";

// Match Card Component
function MatchCard({ match }) {
  const navigate = useNavigate();
  const score = match.score || {};

  return (
    <div className="rounded-2xl border border-slate-800 bg-[#111a2b] p-5 transition hover:border-emerald-500/50">

      <div className="mb-5 flex items-center justify-between">
        <span className="text-sm text-slate-400">
          Cricket Match
        </span>

        <span className="flex items-center gap-2 rounded-full bg-red-500/15 px-3 py-1 text-xs font-bold text-red-400">
          <Radio size={13} />
          {match.status?.toUpperCase() || "UNKNOWN"}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-4">

        <div>
          <p className="text-lg font-bold">
            {match.team1}
          </p>

          <p className="mt-2 text-3xl font-black">
            {score.runs ?? match.totalRuns ?? 0}/
            {score.wickets ?? match.wickets ?? 0}
          </p>
        </div>

        <div>
          <p className="text-lg font-bold">
            {match.team2}
          </p>

          <p className="mt-2 text-sm text-slate-400">
            {match.status === "live"
              ? "Batting / bowling"
              : match.status}
          </p>
        </div>

      </div>

      <div className="mt-5 border-t border-slate-800 pt-4">

        <p className="text-sm text-slate-300">
          Overs: {score.overs ?? "—"}
        </p>

        <p className="mt-2 text-sm text-emerald-400">
          Run Rate: {score.runRate ?? "—"}
        </p>

      </div>

      <button
        onClick={() => navigate(`/match/${match._id}`)}
        className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-3 font-bold text-slate-950 hover:bg-emerald-400"
      >
        View Match
        <ChevronRight size={18} />
      </button>

    </div>
  );
}

// Home Page
function Home() {
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchMatches = async () => {
    try {
      setError("");

      const response = await api.get("/matches");

      setMatches(response.data);

    } catch (err) {
      console.error("Match fetch error:", err);

      setError(
        "Unable to load matches. Check whether the backend is running."
      );

    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMatches();

    const interval = setInterval(fetchMatches, 10000);

    return () => clearInterval(interval);
  }, []);

  return (
    <div className="min-h-screen">

      {/* Navbar */}
      <nav className="border-b border-slate-800 bg-[#0b1220]">

        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5">

          <Link to="/" className="text-2xl font-black">
            KRIK
            <span className="text-emerald-400">
              BUZZ
            </span>
          </Link>

          <div className="hidden items-center gap-8 text-sm text-slate-300 md:flex">

            <Link to="/" className="text-emerald-400">
              Home
            </Link>

            <Link to="/" className="hover:text-emerald-400">
              Matches
            </Link>

            <Link to="/leaderboard" className="hover:text-emerald-400">
              Leaderboard
            </Link>

          </div>

          <button className="rounded-xl bg-emerald-500 px-5 py-2 font-bold text-slate-950">
            Login
          </button>

        </div>
      </nav>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-6 py-12">

        {/* Hero Section */}
        <section className="mb-12">

          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-4 py-2 text-sm text-emerald-400">

            <Activity size={16} />
            Your Cricket Universe

          </div>

          <h2 className="max-w-3xl text-4xl font-black leading-tight md:text-6xl">

            Every Ball. Every Run.

            <span className="block text-emerald-400">
              Every Moment.
            </span>

          </h2>

          <p className="mt-5 max-w-xl text-slate-400">

            Follow live scores, track every delivery, make predictions
            and experience cricket with AI-powered insights.

          </p>

        </section>

        {/* Live Matches */}
        <section>

          <div className="mb-6 flex items-center justify-between">

            <div>
              <h3 className="text-2xl font-bold">
                Live Matches
              </h3>

              <p className="mt-1 text-sm text-slate-400">
                Real-time data from your backend
              </p>
            </div>

            <button
              onClick={fetchMatches}
              className="flex items-center gap-2 text-sm text-emerald-400"
            >
              <RefreshCw size={16} />
              Refresh
            </button>

          </div>

          {loading ? (

            <p className="text-slate-400">
              Loading matches...
            </p>

          ) : error ? (

            <p className="text-red-400">
              {error}
            </p>

          ) : matches.length === 0 ? (

            <p className="text-slate-400">
              No matches available yet.
            </p>

          ) : (

            <div className="grid gap-6 md:grid-cols-2">

              {matches.map((match) => (
                <MatchCard
                  key={match._id}
                  match={match}
                />
              ))}

            </div>

          )}

        </section>

        {/* Features */}
        <section className="mt-12 grid gap-5 md:grid-cols-3">

          {[
            {
              icon: Activity,
              title: "Live Scores",
              text: "Track every ball in real time.",
            },
            {
              icon: Trophy,
              title: "Leaderboard",
              text: "Compete with cricket fans.",
            },
            {
              icon: CalendarDays,
              title: "Predictions",
              text: "Predict match outcomes.",
            },
          ].map(({ icon: Icon, title, text }) => (

            <div
              key={title}
              className="rounded-2xl border border-slate-800 bg-[#111a2b] p-6"
            >

              <Icon
                className="mb-4 text-emerald-400"
                size={28}
              />

              <h4 className="text-lg font-bold">
                {title}
              </h4>

              <p className="mt-2 text-sm text-slate-400">
                {text}
              </p>

            </div>

          ))}

        </section>

      </main>

      {/* Footer */}
      <footer className="mt-16 border-t border-slate-800 py-6 text-center text-sm text-slate-500">

        © 2026 Krikbuzz Live. Built for cricket fans.

      </footer>

    </div>
  );
}

// Main App with Routing
export default function App() {
  return (
    <BrowserRouter>

      <Routes>

        <Route
          path="/"
          element={<Home />}
        />

        <Route
          path="/match/:id"
          element={<MatchDetails />}
        />

      </Routes>

    </BrowserRouter>
  );
}
