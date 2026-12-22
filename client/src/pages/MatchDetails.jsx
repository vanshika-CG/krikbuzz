
import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { ArrowLeft, Radio, RefreshCw } from "lucide-react";
import api from "../services/api";

export default function MatchDetails() {
  const { id } = useParams();

  const [match, setMatch] = useState(null);
  const [balls, setBalls] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [ballsError, setBallsError] = useState("");

  const fetchMatchDetails = async () => {
    try {
      setError("");

      // Fetch match data independently
      const matchesResponse = await api.get("/matches");

      const foundMatch = matchesResponse.data.find(
        (item) => item._id === id
      );

      if (!foundMatch) {
        setError("Match not found.");
        return;
      }

      setMatch(foundMatch);

      // Fetch balls separately
      try {
        const ballsResponse = await api.get(
          `/matches/${id}/balls`
        );

        const data = ballsResponse.data;

        setBalls(
          Array.isArray(data)
            ? data
            : data.balls || []
        );

        setBallsError("");
      } catch (ballError) {
        console.error("Balls API error:", ballError);
        setBallsError("Commentary is temporarily unavailable.");
      }

    } catch (err) {
      console.error("Match API error:", err);
      setError("Unable to load match details.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMatchDetails();

    const interval = setInterval(fetchMatchDetails, 10000);

    return () => clearInterval(interval);
  }, [id]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#080d18] p-10 text-center text-slate-400">
        Loading match...
      </div>
    );
  }

  if (error || !match) {
    return (
      <div className="min-h-screen bg-[#080d18] p-10 text-center text-red-400">
        {error}
        <div className="mt-5">
          <Link to="/" className="text-emerald-400">
            Back to Home
          </Link>
        </div>
      </div>
    );
  }

  const score = match.score || {};

  return (
    <main className="min-h-screen bg-[#080d18] px-5 py-8 text-white">
      <div className="mx-auto max-w-5xl">

        <Link
          to="/"
          className="mb-8 inline-flex items-center gap-2 text-emerald-400"
        >
          <ArrowLeft size={18} />
          Back to Home
        </Link>

        {/* Scoreboard */}
        <div className="rounded-2xl border border-slate-800 bg-[#111a2b] p-6">

          <div className="mb-6 flex items-center justify-between">
            <span className="text-sm text-slate-400">
              Cricket Match Centre
            </span>

            <span className="flex items-center gap-2 rounded-full bg-red-500/15 px-3 py-1 text-sm font-bold text-red-400">
              <Radio size={15} />
              {match.status?.toUpperCase()}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-5">

            <div>
              <h2 className="text-xl font-bold">
                {match.team1}
              </h2>

              <p className="mt-3 text-4xl font-black">
                {score.runs ?? match.totalRuns ?? 0}/
                {score.wickets ?? match.wickets ?? 0}
              </p>

              <p className="mt-2 text-sm text-slate-400">
                Overs: {score.overs ?? "—"}
              </p>
            </div>

            <div>
              <h2 className="text-xl font-bold">
                {match.team2}
              </h2>

              <p className="mt-3 text-lg text-slate-400">
                {match.status === "live" ? "Bowling" : match.status}
              </p>
            </div>

          </div>

          <div className="mt-6 grid grid-cols-2 gap-4 border-t border-slate-800 pt-5">

            <div>
              <p className="text-sm text-slate-400">Run Rate</p>
              <p className="mt-1 text-xl font-bold text-emerald-400">
                {score.runRate ?? "—"}
              </p>
            </div>

            <div>
              <p className="text-sm text-slate-400">Innings</p>
              <p className="mt-1 text-xl font-bold">
                {match.innings}
              </p>
            </div>

          </div>
        </div>

        {/* Commentary */}
        <section className="mt-8">

          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold">
                Ball-by-Ball Commentary
              </h2>

              <p className="mt-1 text-sm text-slate-400">
                Match deliveries
              </p>
            </div>

            <button
              onClick={fetchMatchDetails}
              className="flex items-center gap-2 text-sm text-emerald-400"
            >
              <RefreshCw size={16} />
              Refresh
            </button>
          </div>

          {ballsError ? (
            <p className="rounded-xl border border-slate-800 bg-[#111a2b] p-5 text-amber-400">
              {ballsError}
            </p>
          ) : balls.length === 0 ? (
            <p className="rounded-xl border border-slate-800 bg-[#111a2b] p-5 text-slate-400">
              No ball-by-ball commentary available yet.
            </p>
          ) : (
            <div className="space-y-3">
              {balls.map((ball) => (
                <div
                  key={ball._id || ball.seq}
                  className="flex items-center gap-4 rounded-xl border border-slate-800 bg-[#111a2b] p-4"
                >
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 font-bold text-emerald-400">
                    {ball.wicket
                      ? "W"
                      : ball.runs ?? ball.batsmanRuns ?? 0}
                  </div>

                  <div>
                    <p className="font-semibold">
                      Over {ball.over}.{ball.ball}
                    </p>

                    <p className="mt-1 text-sm text-slate-400">
                      {ball.commentary ||
                        (ball.wicket
                          ? "Wicket!"
                          : `${ball.runs ?? 0} runs scored`)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}

        </section>
      </div>
    </main>
  );
}
