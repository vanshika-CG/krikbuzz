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
    sub: "Tight",
    idle: "border-[#72b296]/20 bg-[#061a14]/70 hover:border-[#f2c96b]/45",
    active: "border-[#f2c96b] bg-[#f2c96b]/18 ring-2 ring-[#f2c96b]/30",
  },
  {
    value: "6-10",
    label: "6 – 10",
    sub: "Steady",
    idle: "border-[#72b296]/20 bg-[#061a14]/70 hover:border-[#f2c96b]/45",
    active: "border-[#f2c96b] bg-[#f2c96b]/18 ring-2 ring-[#f2c96b]/30",
  },
  {
    value: "11+",
    label: "11+",
    sub: "Big Over",
    idle: "border-[#72b296]/20 bg-[#061a14]/70 hover:border-[#f2c96b]/45",
    active: "border-[#f2c96b] bg-[#f2c96b]/18 ring-2 ring-[#f2c96b]/30",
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
    if (!isAuthenticated || !match) {
      setMyPredictions([]);
      return;
    }
    try {
      const { data } = await getMyPredictionsApi(match.matchId);
      setMyPredictions(Array.isArray(data?.predictions) ? data.predictions : []);
    } catch {
      // non-fatal
    }
  }, [isAuthenticated, match]);

  useEffect(() => {
    const timer = setTimeout(fetchMyPredictions, 0);
    return () => clearTimeout(timer);
  }, [fetchMyPredictions, scoredSignal]);

  const submittedForTarget = myPredictions.find(
    (p) =>
      Number(p.innings) === Number(innings) && Number(p.over) === Number(targetOver)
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
    <div className="space-y-4">
      <div className="stadium-card rounded-3xl p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#f2c96b]/20 text-[#f2c96b]">
              <Sparkles size={16} />
            </span>
            <div>
              <h3 className="font-display text-xl font-extrabold text-white uppercase">
                Predict Next Over
              </h3>
              <p className="text-[11px] text-[#98b4a8]">
                Inn {innings} ·{" "}
                <span className="font-mono font-semibold text-[#f2c96b]">
                  {noMoreOvers ? "Final Over" : `Over ${targetOver}`}
                </span>
              </p>
            </div>
          </div>

          <span
            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold tracking-wider uppercase ${
              isCompleted || noMoreOvers
                ? "bg-white/10 text-[#98b4a8]"
                : submittedForTarget
                ? "bg-emerald-500/20 text-emerald-200"
                : "gold-pill"
            }`}
          >
            {isCompleted || noMoreOvers
              ? "Closed"
              : submittedForTarget
              ? "Locked"
              : "Open"}
          </span>
        </div>

        <div className="stadium-subcard mt-3.5 rounded-xl px-3.5 py-2.5 text-xs text-[#d5e3dc]">
          {isCompleted ? (
            "Match completed. Check the final standings below."
          ) : noMoreOvers ? (
            `Final over of Innings ${innings} in progress.`
          ) : overAlreadyStarted ? (
            <>
              Over <strong className="text-white">{currentOver}</strong> live — pick
              runs for{" "}
              <strong className="text-[#f2c96b]">Over {targetOver}</strong>.
            </>
          ) : (
            <>
              Lock your pick before ball 1 of{" "}
              <strong className="text-white">Over {targetOver}</strong>!
            </>
          )}
        </div>

        {submittedForTarget ? (
          <div className="mt-4 rounded-2xl border border-[#f2c96b]/40 bg-[#f2c96b]/12 p-4 text-center">
            <CheckCircle2 size={24} className="mx-auto text-[#f2c96b]" />
            <p className="mt-2 font-display text-xl font-bold text-white uppercase">
              Locked for Over {targetOver}
            </p>
            <p className="mt-1 text-xs text-[#f5d88f]">
              Your pick:{" "}
              <span className="rounded-full bg-[#f2c96b]/20 px-2.5 py-0.5 font-mono font-bold">
                {submittedForTarget.bucket} runs
              </span>
            </p>
            <p className="mt-1.5 text-[11px] text-[#98b4a8]">
              Scores automatically when Over {targetOver} finishes.
            </p>
          </div>
        ) : (
          !isCompleted &&
          !noMoreOvers && (
            <>
              <div className="mt-4 grid grid-cols-3 gap-2">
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
                      className={`flex min-h-[72px] flex-col items-center justify-center rounded-2xl border px-2 py-2.5 text-center transition active:scale-[0.97] ${
                        active ? b.active : b.idle
                      }`}
                    >
                      <span className="font-score text-2xl font-extrabold text-white">
                        {b.label}
                      </span>
                      <span className="mt-0.5 text-[10px] font-medium text-[#98b4a8]">
                        {b.sub}
                      </span>
                    </button>
                  );
                })}
              </div>

              {error && (
                <div
                  role="alert"
                  className="mt-3 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs text-rose-200"
                >
                  {error}
                </div>
              )}

              <button
                type="button"
                disabled={submitting}
                onClick={handleSubmit}
                className="gold-pill mt-4 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full text-sm font-extrabold uppercase tracking-wide transition hover:brightness-105 active:scale-[0.99] disabled:opacity-60"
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
                  : `Lock ${selectedBucket} Runs`}
              </button>
            </>
          )
        )}

        <div className="mt-3.5 flex items-center justify-between border-t border-[#72b296]/15 pt-3 text-[11px] text-[#98b4a8]">
          <span className="inline-flex items-center gap-1">
            <Info size={12} />
            Points
          </span>
          <span className="font-mono">
            <span className="text-[#f2c96b]">10</span> exact ·{" "}
            <span className="text-white">3</span> close ·{" "}
            <span className="text-[#5c7c6f]">0</span> miss
          </span>
        </div>
      </div>

      {isAuthenticated && myPredictions.length > 0 && (
        <div className="stadium-card rounded-3xl p-4">
          <h4 className="mb-2.5 flex items-center gap-1.5 font-display text-lg font-extrabold text-white uppercase">
            <History size={15} className="text-[#f2c96b]" />
            Your Picks
          </h4>
          <div className="space-y-1.5">
            {myPredictions.slice(0, 5).map((p) => (
              <div
                key={p._id}
                className="flex items-center justify-between rounded-xl bg-[#061a14]/65 px-3 py-2 text-xs"
              >
                <span className="text-[#d5e3dc]">
                  Inn {p.innings} · O{p.over}{" "}
                  <span className="ml-1 rounded bg-[#143d30] px-1.5 py-0.5 font-mono text-[10px] text-white">
                    {p.bucket}
                  </span>
                </span>
                {p.scored ? (
                  <span
                    className={`font-mono font-bold ${
                      p.points === 10
                        ? "text-[#f2c96b]"
                        : p.points === 3
                        ? "text-white"
                        : "text-[#5c7c6f]"
                    }`}
                  >
                    +{p.points}
                  </span>
                ) : (
                  <span className="text-[10px] font-semibold text-[#f2c96b] uppercase">
                    Pending
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="stadium-card rounded-3xl p-4">
        <div className="mb-3 flex items-center justify-between">
          <h4 className="flex items-center gap-1.5 font-display text-lg font-extrabold text-white uppercase">
            <Trophy size={15} className="text-[#f2c96b]" />
            Match Standings
          </h4>
          <span className="text-[11px] text-[#87a699]">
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
