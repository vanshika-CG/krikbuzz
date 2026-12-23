
import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import {
  ArrowLeft,
  Radio,
  Wifi,
  WifiOff,
} from "lucide-react";
import api from "../services/api";
import { createMatchSocket } from "../services/socket";

export default function MatchDetails() {
  const { id } = useParams();

  const [match, setMatch] = useState(null);
  const [balls, setBalls] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [connected, setConnected] = useState(false);
  const [aiCommentary, setAiCommentary] = useState("");

  // Load match and previous deliveries
  useEffect(() => {
    let active = true;

    const loadMatch = async () => {
      try {
        const response = await api.get("/matches");

        const foundMatch = response.data.find(
          (item) => item._id === id
        );

        if (!foundMatch) {
          throw new Error("Match not found");
        }

        const ballResponse = await api.get(
          `/matches/${foundMatch.matchId}/balls`
        );

        const data = ballResponse.data;

        const previousBalls = Array.isArray(data)
          ? data
          : data.balls || [];

        if (!active) return;

        setMatch(foundMatch);
        setBalls(
          [...previousBalls].sort((a, b) => a.seq - b.seq)
        );
        setError("");
      } catch (err) {
        console.error("Match loading error:", err);
        if (active) setError("Unable to load match details.");
      } finally {
        if (active) setLoading(false);
      }
    };

    loadMatch();

    return () => {
      active = false;
    };
  }, [id]);

  // Connect to real-time Socket.IO events
  useEffect(() => {
    if (!match?.matchId) return;

    const lastSeq = balls.length
      ? Math.max(...balls.map((ball) => Number(ball.seq) || 0))
      : 0;

    const socket = createMatchSocket(match.matchId, lastSeq);

    socket.on("connect", () => {
      setConnected(true);
      console.log("Connected to live match:", match.matchId);
    });

    socket.on("disconnect", () => {
      setConnected(false);
    });

    socket.on("connect_error", (err) => {
      console.error("Socket connection error:", err.message);
      setConnected(false);
    });

    socket.on("ball", (data) => {
      setBalls((previous) => {
        if (previous.some((ball) => ball.seq === data.seq)) {
          return previous;
        }

        return [...previous, data].sort(
          (a, b) => a.seq - b.seq
        );
      });

      // Refresh scoreboard from the database
      api.get("/matches")
        .then((response) => {
          const updated = response.data.find(
            (item) => item._id === id
          );

          if (updated) setMatch(updated);
        })
        .catch((err) => {
          console.error("Score refresh error:", err);
        });
    });

    socket.on("commentary", (data) => {
      const message =
        data.commentary ||
        data.text ||
        data.message;

      if (message) {
        setAiCommentary(message);
      }
    });

    socket.on("replay-complete", (data) => {
      console.log("Missed deliveries replayed:", data.lastSeq);
    });

    return () => {
      socket.disconnect();
    };
  }, [match?.matchId, id]);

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
        {error || "Match not found"}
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

        {/* Connection status */}
        <div className="mb-5 flex items-center gap-2 text-sm">
          {connected ? (
            <>
              <Wifi size={17} className="text-emerald-400" />
              <span className="text-emerald-400">
                Live connection
              </span>
            </>
          ) : (
            <>
              <WifiOff size={17} className="text-amber-400" />
              <span className="text-amber-400">
                Connecting to live match...
              </span>
            </>
          )}
        </div>

        {/* Scoreboard */}
        <section className="rounded-2xl border border-slate-800 bg-[#111a2b] p-6">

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
              <h2 className="text-xl font-bold">{match.team1}</h2>
              <p className="mt-3 text-4xl font-black">
                {score.runs ?? match.totalRuns ?? 0}/
                {score.wickets ?? match.wickets ?? 0}
              </p>
              <p className="mt-2 text-sm text-slate-400">
                Overs: {score.overs ?? "—"}
              </p>
            </div>

            <div>
              <h2 className="text-xl font-bold">{match.team2}</h2>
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
              <p className="mt-1 text-xl font-bold">{match.innings}</p>
            </div>
          </div>
        </section>

        {/* AI Commentary */}
        {aiCommentary && (
          <section className="mt-6 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-5">
            <p className="mb-2 text-sm font-bold text-emerald-400">
              AI MATCH COMMENTARY
            </p>
            <p className="text-slate-200">{aiCommentary}</p>
          </section>
        )}

        {/* Ball by ball */}
        <section className="mt-8">
          <h2 className="mb-2 text-2xl font-bold">
            Ball-by-Ball Commentary
          </h2>
          <p className="mb-5 text-sm text-slate-400">
            Every delivery, updated live
          </p>

          {balls.length === 0 ? (
            <p className="rounded-xl bg-[#111a2b] p-5 text-slate-400">
              No deliveries available yet.
            </p>
          ) : (
            <div className="space-y-3">
              {[...balls].reverse().map((ball) => (
                <div
                  key={ball.seq}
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
