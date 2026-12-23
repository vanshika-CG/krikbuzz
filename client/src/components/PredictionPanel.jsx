import { useCallback, useEffect, useState } from "react";
import {
  Sparkles,
  Lock,
  CheckCircle2,
  Loader2,
  Trophy,
  Info,
  History,
} from "lucide-react";
import {
  createPredictionApi,
  getMyPredictionsApi,
  getErrorMessage,
} from "../services/api";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { getPredictionWindow } from "../utils/cricket";
import LeaderboardTable from "./LeaderboardTable";

const BUCKETS = [
  {
    value: "0-5",
    label: "0 – 5",
    sub: "Tight over",
    accent: "from-slate-600/30 to-slate-800/30 border-slate-500/40",
    active: "border-emerald-400 bg-emerald-500/15 ring-2 ring-emerald-500/25",
  },
  {
    value: "6-10",
    label: "6 – 10",
    sub: "Balanced",
    accent: "from-sky-500/20 to-blue-900/20 border-sky-500/30",
    active: "border-sky-400 bg-sky-500/15 ring-2 ring-sky-500/25",
  },
  {
    value: "11+",
    label: "11+",
    sub: "Big over!",
    accent: "from-amber-500/20 to-orange-900/20 border-amber-500/30",
    active: "border-amber-400 bg-amber-500/15 ring-2 ring-amber-500/25",
  },
];

export default function PredictionPanel({
  match,
  balls,
  leaderboard,
  scoredSignal = 0,
  onMatchRefresh,
}) {
  const { user, isAuthenticated, openAuthModal } = useAuth();
  const { showToast } = useToast();

  const { innings, currentOver, overAlreadyStarted, targetOver } =
    getPredictionWindow(match, balls);

  const [selectedBucket, setSelectedBucket] = useState("6-10");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [myPredictions, setMyPredictions] = useState([]);

  const fetchMyPredictions = useCallback(async () => {
    if (!isAuthenticated || !match?.matchId) {
      setMyPredictions([]);
      return;
    }
    try {
      const { data } = await getMyPredictionsApi(match.matchId);
      setMyPredictions(Array.isArray(data?.predictions) ? data.predictions : []);
    } catch {
      // non-fatal
    }
  }, [isAuthenticated, match?.matchId]);

  useEffect(() => {
    const timer = setTimeout(fetchMyPredictions, 0);
    return () => clearTimeout(timer);
  }, [fetchMyPredictions, scoredSignal]);

  const submittedForTarget = myPredictions.find(
    (p) => Number(p.innings) === Number(innings) && Number(p.over) === Number(targetOver)
  );
  const isCompleted = match?.status !== "live";
  const maxOvers = match?.maxOvers || 20;
  const noMoreOvers = targetOver > maxOvers;

  const handleSubmit = async () => {
    setError("");

    if (!isAuthenticated) {
      openAuthModal("login", "Sign in to submit your over prediction.");
      return;
    }

    try {
      setSubmitting(true);
      const { data } = await createPredictionApi(match.matchId, {
        innings,
        over: targetOver,
        bucket: selectedBucket,
      });

      if (data?.prediction) {
        setMyPredictions((prev) => [
          data.prediction,
          ...prev.filter((p) => p._id !== data.prediction._id),
        ]);
      } else {
        fetchMyPredictions();
      }

      showToast(
        `Locked in ${selectedBucket} runs for Over ${targetOver}!`,
        "success"
      );
      onMatchRefresh?.();
    } catch (err) {
      const status = err.response?.status;
      const msg = getErrorMessage(err, "Unable to submit prediction.");
      setError(msg);
      if (status === 409) {
        fetchMyPredictions();
        onMatchRefresh?.();
      }
      showToast(msg, "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Prediction Card */}
      <div className="rounded-2xl border border-slate-800/80 bg-[#0d1526]/85 p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
              <Sparkles size={15} />
            </span>
            <div>
              <h3 className="font-display text-sm font-bold text-white">
                Over Runs Predictor
              </h3>
              <p className="text-[11px] text-slate-400">
                Innings {innings} · Target{" "}
                <span className="font-mono font-bold text-emerald-300">
                  {noMoreOvers ? "Final Over" : `Over ${targetOver}`}
                </span>
              </p>
            </div>
          </div>

          <span
            className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold tracking-wider uppercase ${
              isCompleted || noMoreOvers
                ? "border-slate-700 bg-slate-800 text-slate-400"
                : submittedForTarget
                ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                : "border-amber-500/40 bg-amber-500/15 text-amber-300"
            }`}
          >
            {isCompleted || noMoreOvers
              ? "Closed"
              : submittedForTarget
              ? "Locked In"
              : "Open"}
          </span>
        </div>

        {/* Status Context */}
        <div className="mt-3 rounded-xl border border-slate-800 bg-slate-950/50 px-3 py-2 text-xs text-slate-300">
          {isCompleted ? (
            "This match is completed. Check the final leaderboard below."
          ) : noMoreOvers ? (
            `Final over of Innings ${innings} is in progress.`
          ) : overAlreadyStarted ? (
            <>
              Over <strong className="text-white">{currentOver}</strong> is
              underway — predicting upcoming{" "}
              <strong className="text-emerald-300">Over {targetOver}</strong>.
            </>
          ) : (
            <>
              Over <strong className="text-white">{targetOver}</strong> has not
              started yet — lock your pick before the first ball!
            </>
          )}
        </div>

        {submittedForTarget ? (
          <div className="mt-4 rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-4 text-center">
            <CheckCircle2 size={24} className="mx-auto text-emerald-400" />
            <p className="mt-2 text-sm font-semibold text-white">
              Prediction locked for Over {targetOver}
            </p>
            <p className="mt-1 text-xs text-emerald-200/90">
              Your pick:{" "}
              <span className="rounded bg-emerald-500/20 px-2 py-0.5 font-mono font-bold text-emerald-300">
                {submittedForTarget.bucket} runs
              </span>
            </p>
            <p className="mt-2 text-[11px] text-slate-400">
              Synced to your account · Scores automatically when Over {targetOver} ends.
            </p>
          </div>
        ) : (
          !isCompleted &&
          !noMoreOvers && (
            <>
              <p className="mt-4 mb-2.5 text-xs font-semibold text-slate-300">
                How many runs in Over {targetOver}?
              </p>

              <div className="grid grid-cols-3 gap-2">
                {BUCKETS.map((b) => {
                  const active = selectedBucket === b.value;
                  return (
                    <button
                      key={b.value}
                      type="button"
                      onClick={() => {
                        setSelectedBucket(b.value);
                        setError("");
                      }}
                      className={`flex flex-col items-center rounded-xl border bg-gradient-to-b px-2 py-3 text-center transition ${
                        active
                          ? b.active
                          : `${b.accent} hover:border-slate-500/60`
                      }`}
                    >
                      <span className="font-score text-lg font-bold text-white">
                        {b.label}
                      </span>
                      <span className="mt-0.5 text-[10px] font-medium text-slate-300">
                        {b.sub}
                      </span>
                    </button>
                  );
                })}
              </div>

              {error && (
                <div className="mt-3 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                  {error}
                </div>
              )}

              <button
                type="button"
                disabled={submitting}
                onClick={handleSubmit}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-2.5 text-sm font-bold text-slate-950 shadow-lg shadow-emerald-500/15 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : !isAuthenticated ? (
                  <Lock size={15} />
                ) : (
                  <CheckCircle2 size={15} />
                )}
                {!isAuthenticated
                  ? "Sign In to Predict"
                  : `Lock Pick (${selectedBucket} runs)`}
              </button>
            </>
          )
        )}

        {/* Scoring Rules */}
        <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-800/80 pt-3 text-[11px] text-slate-400">
          <span className="inline-flex items-center gap-1">
            <Info size={12} className="text-slate-500" />
            Scoring
          </span>
          <span className="font-mono">
            <span className="text-emerald-300">10</span> exact ·{" "}
            <span className="text-sky-300">3</span> close ·{" "}
            <span className="text-slate-500">0</span> miss
          </span>
        </div>
      </div>

      {/* Recent Picks History */}
      {isAuthenticated && myPredictions.length > 0 && (
        <div className="rounded-2xl border border-slate-800/80 bg-[#0d1526]/85 p-4">
          <h4 className="mb-2.5 flex items-center gap-1.5 font-display text-sm font-bold text-white">
            <History size={14} className="text-sky-400" />
            Your Picks
          </h4>
          <div className="space-y-1.5">
            {myPredictions.slice(0, 5).map((p) => (
              <div
                key={p._id}
                className="flex items-center justify-between rounded-lg border border-slate-800/70 bg-slate-950/40 px-3 py-2 text-xs"
              >
                <span className="text-slate-300">
                  Inn {p.innings} · Over {p.over}{" "}
                  <span className="ml-1 rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-200">
                    {p.bucket}
                  </span>
                </span>
                {p.scored ? (
                  <span
                    className={`font-mono font-bold ${
                      p.points === 10
                        ? "text-emerald-300"
                        : p.points === 3
                        ? "text-sky-300"
                        : "text-slate-500"
                    }`}
                  >
                    +{p.points} pts
                  </span>
                ) : (
                  <span className="text-[10px] font-semibold text-amber-300 uppercase">
                    Pending
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Mini Leaderboard */}
      <div className="rounded-2xl border border-slate-800/80 bg-[#0d1526]/85 p-4">
        <div className="mb-3 flex items-center justify-between">
          <h4 className="flex items-center gap-1.5 font-display text-sm font-bold text-white">
            <Trophy size={15} className="text-amber-400" />
            Match Standings
          </h4>
          <span className="text-[11px] text-slate-500">
            {leaderboard.length} player{leaderboard.length === 1 ? "" : "s"}
          </span>
        </div>
        <LeaderboardTable
          leaderboard={leaderboard}
          currentUserId={user?.id}
          compact
        />
      </div>
    </div>
  );
}
