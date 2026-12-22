
import { Activity, Trophy, CalendarDays, ChevronRight, Radio } from "lucide-react";

const matches = [
  {
    team1: "IND",
    team2: "AUS",
    name1: "India",
    name2: "Australia",
    score1: "186/4",
    score2: "142/6",
    overs: "16.2 overs",
    status: "LIVE",
    detail: "India needs 43 runs in 22 balls",
  },
  {
    team1: "ENG",
    team2: "SA",
    name1: "England",
    name2: "South Africa",
    score1: "Upcoming",
    score2: "Upcoming",
    overs: "Tomorrow • 7:30 PM",
    status: "UPCOMING",
    detail: "T20 International",
  },
];

function MatchCard({ match }) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-[#111a2b] p-5 transition hover:border-emerald-500/50">
      <div className="mb-5 flex items-center justify-between">
        <span className="text-sm text-slate-400">International Cricket</span>
        <span className={`flex items-center gap-2 rounded-full px-3 py-1 text-xs font-bold ${
          match.status === "LIVE"
            ? "bg-red-500/15 text-red-400"
            : "bg-blue-500/15 text-blue-400"
        }`}>
          {match.status === "LIVE" && <Radio size={13} />}
          {match.status}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <p className="text-lg font-bold">{match.name1}</p>
          <p className="mt-2 text-3xl font-black">{match.score1}</p>
        </div>
        <div>
          <p className="text-lg font-bold">{match.name2}</p>
          <p className="mt-2 text-3xl font-black">{match.score2}</p>
        </div>
      </div>

      <div className="mt-5 border-t border-slate-800 pt-4">
        <p className="text-sm text-slate-300">{match.overs}</p>
        <p className="mt-2 text-sm text-emerald-400">{match.detail}</p>
      </div>

      <button className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-3 font-bold text-slate-950 hover:bg-emerald-400">
        View Match <ChevronRight size={18} />
      </button>
    </div>
  );
}

export default function App() {
  return (
    <div className="min-h-screen">
      <nav className="border-b border-slate-800 bg-[#0b1220]">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
          <h1 className="text-2xl font-black tracking-tight">
            KRIK<span className="text-emerald-400">BUZZ</span>
          </h1>

          <div className="hidden items-center gap-8 text-sm text-slate-300 md:flex">
            <a href="#" className="text-emerald-400">Home</a>
            <a href="#" className="hover:text-emerald-400">Matches</a>
            <a href="#" className="hover:text-emerald-400">Leaderboard</a>
          </div>

          <button className="rounded-xl bg-emerald-500 px-5 py-2 font-bold text-slate-950 hover:bg-emerald-400">
            Login
          </button>
        </div>
      </nav>

      <main className="mx-auto max-w-7xl px-6 py-12">
        <section className="mb-12">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-4 py-2 text-sm text-emerald-400">
            <Activity size={16} /> Your Cricket Universe
          </div>

          <h2 className="max-w-3xl text-4xl font-black leading-tight md:text-6xl">
            Every Ball. Every Run.
            <span className="block text-emerald-400">Every Moment.</span>
          </h2>

          <p className="mt-5 max-w-xl text-slate-400">
            Follow live cricket scores, track every delivery, make predictions
            and experience cricket with AI-powered insights.
          </p>
        </section>

        <section>
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h3 className="text-2xl font-bold">Featured Matches</h3>
              <p className="mt-1 text-sm text-slate-400">Follow the action live</p>
            </div>
            <span className="flex items-center gap-2 text-sm text-emerald-400">
              <Radio size={16} /> Live Centre
            </span>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            {matches.map((match) => (
              <MatchCard key={match.team1} match={match} />
            ))}
          </div>
        </section>

        <section className="mt-12 grid gap-5 md:grid-cols-3">
          {[
            { icon: Activity, title: "Live Scores", text: "Track every ball in real time." },
            { icon: Trophy, title: "Leaderboard", text: "Compete with cricket fans." },
            { icon: CalendarDays, title: "Predictions", text: "Predict match outcomes." },
          ].map(({ icon: Icon, title, text }) => (
            <div key={title} className="rounded-2xl border border-slate-800 bg-[#111a2b] p-6">
              <Icon className="mb-4 text-emerald-400" size={28} />
              <h4 className="text-lg font-bold">{title}</h4>
              <p className="mt-2 text-sm text-slate-400">{text}</p>
            </div>
          ))}
        </section>
      </main>

      <footer className="mt-16 border-t border-slate-800 py-6 text-center text-sm text-slate-500">
        © 2026 Krikbuzz Live. Built for cricket fans.
      </footer>
    </div>
  );
}
