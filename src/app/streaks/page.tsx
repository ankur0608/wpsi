"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useUser } from "@/context/UserContext";
import { ChartNoAxesColumnIncreasing, ChevronLeft, ChevronRight, Crown, Flame, Gift, Lock, Sparkles, Check } from "lucide-react";

interface MilestoneItem {
  id: string;
  family: "weekly" | "monthly";
  threshold: number;
  xp: number;
  claimed?: boolean;
}

interface StreaksPayload {
  todayIST: string;
  currentStreak: number;
  bestStreak: number;
  totalQualifyingDays: number;
  distinctActiveDays: number;
  consistencyScore: number;
  todayComplete: boolean;
  streakDates: string[];
  claimedIds: string[];
  readyToClaim: MilestoneItem[];
  nextMilestone: { threshold: number; totalXp: number; families: string[] };
  unlockedMilestones: MilestoneItem[];
  streakPolicy: {
    weekly_interval_days: number;
    weekly_xp: number;
    monthly_interval_days: number;
    monthly_xp: number;
  };
}

function parseUTC(dateKey: string) {
  return Date.parse(`${dateKey}T00:00:00.000Z`);
}

function shiftDate(dateKey: string, days: number) {
  return new Date(parseUTC(dateKey) + days * 86400000).toISOString().slice(0, 10);
}

function weekdayShort(dateKey: string) {
  return new Date(parseUTC(dateKey)).toLocaleDateString("en-IN", {
    weekday: "short",
    timeZone: "UTC",
  });
}

export default function StreaksPage() {
  const { refreshUser } = useUser();
  const [data, setData] = useState<StreaksPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [claimingKey, setClaimingKey] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [calYear, setCalYear] = useState<number>(2026);
  const [calMonth, setCalMonth] = useState<number>(0); // 0-11
  const [mFilter, setMFilter] = useState<"all" | "ready" | "claimed">("all");
  const [limit, setLimit] = useState(8);

  const loadStreaks = useCallback(async (initCalendar = false) => {
    try {
      const res = await fetch("/api/rewards/streaks", { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          setData(json.data);
          if (initCalendar && json.data.todayIST) {
            const [y, m] = json.data.todayIST.split("-").map(Number);
            setCalYear(y);
            setCalMonth(m - 1);
          }
        }
      }
    } catch (e) {
      console.error("Failed to fetch streaks", e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStreaks(true);
  }, [loadStreaks]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const handleClaim = async (target?: { family: "weekly" | "monthly"; threshold: number }) => {
    const key = target ? `${target.family}:${target.threshold}` : "all";
    setClaimingKey(key);
    try {
      const res = await fetch("/api/rewards/streaks/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(target || {}),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Could not claim milestone");
      } else {
        await loadStreaks(false);
        await refreshUser();
        showToast(`+${json.data.totalXpAwarded} XP claimed and added to your wallet & Net XP!`);
      }
    } catch {
      showToast("Network error claiming milestone");
    } finally {
      setClaimingKey(null);
    }
  };

  const dateSet = useMemo(() => new Set(data?.streakDates || []), [data?.streakDates]);

  const calendarCells = useMemo(() => {
    if (!data) return [];
    const first = new Date(Date.UTC(calYear, calMonth, 1));
    const daysInMonth = new Date(Date.UTC(calYear, calMonth + 1, 0)).getUTCDate();
    const leadingEmpty = (first.getUTCDay() + 6) % 7; // Monday = 0
    const cells: Array<{ key: string; day: number | null; done?: boolean; future?: boolean; isToday?: boolean }> = [];

    for (let i = 0; i < leadingEmpty; i++) {
      cells.push({ key: `pad-${i}`, day: null });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const iso = new Date(Date.UTC(calYear, calMonth, day)).toISOString().slice(0, 10);
      cells.push({
        key: iso,
        day,
        done: dateSet.has(iso),
        future: iso > data.todayIST,
        isToday: iso === data.todayIST,
      });
    }
    return cells;
  }, [calYear, calMonth, data, dateSet]);

  const displayedMilestones = useMemo(() => {
    if (!data) return [];
    const claimedSet = new Set(data.claimedIds);
    const weeklyInt = data.streakPolicy.weekly_interval_days;
    const monthlyInt = data.streakPolicy.monthly_interval_days;

    if (mFilter === "ready") return data.readyToClaim;
    if (mFilter === "claimed") return data.unlockedMilestones.filter((m) => claimedSet.has(m.id));

    // All milestones: unlocked + upcoming recurring milestones
    const maxDay = data.bestStreak + limit * weeklyInt + monthlyInt;
    const future: MilestoneItem[] = [];
    for (let d = weeklyInt; d <= maxDay; d += weeklyInt) {
      if (d > data.bestStreak) {
        future.push({
          id: `weekly:${d}`,
          family: "weekly",
          threshold: d,
          xp: data.streakPolicy.weekly_xp,
          claimed: false,
        });
      }
    }
    for (let d = monthlyInt; d <= maxDay; d += monthlyInt) {
      if (d > data.bestStreak) {
        future.push({
          id: `monthly:${d}`,
          family: "monthly",
          threshold: d,
          xp: data.streakPolicy.monthly_xp,
          claimed: false,
        });
      }
    }

    const combined = [...data.readyToClaim, ...future, ...data.unlockedMilestones.filter((m) => claimedSet.has(m.id))];
    combined.sort((a, b) => a.threshold - b.threshold || a.family.localeCompare(b.family));
    return combined.slice(0, limit);
  }, [data, mFilter, limit]);

  if (loading || !data) {
    return (
      <div className="flex h-[75vh] flex-col items-center justify-center bg-dark-50">
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-orange-500/20 border-t-orange-500" />
        <p className="mt-4 text-xs font-bold uppercase tracking-widest text-orange-600">
          Loading Streak Journey...
        </p>
      </div>
    );
  }

  const weekStrip = Array.from({ length: 7 }, (_, idx) => shiftDate(data.todayIST, idx - 6));
  const currentMonthPrefix = `${calYear}-${String(calMonth + 1).padStart(2, "0")}`;
  const todayMonthPrefix = data.todayIST.slice(0, 7);
  const monthQualifyingCount = data.streakDates.filter((d) => d.startsWith(currentMonthPrefix)).length;
  const calTitle = new Date(Date.UTC(calYear, calMonth, 1)).toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

  const changeMonth = (delta: number) => {
    const next = new Date(Date.UTC(calYear, calMonth + delta, 1));
    const prefix = next.toISOString().slice(0, 7);
    if (prefix > todayMonthPrefix || next.getUTCFullYear() < 2020) return;
    setCalYear(next.getUTCFullYear());
    setCalMonth(next.getUTCMonth());
  };

  const resetToTodayMonth = () => {
    const [y, m] = data.todayIST.split("-").map(Number);
    setCalYear(y);
    setCalMonth(m - 1);
  };

  const readyTotalXp = data.readyToClaim.reduce((sum, m) => sum + m.xp, 0);
  const daysToNext = Math.max(0, data.nextMilestone.threshold - data.currentStreak);
  const nextProgressPct = Math.min(100, Math.round((data.currentStreak / data.nextMilestone.threshold) * 100));

  return (
    <div className="bg-dark-50 w-full font-sans text-dark-800 pb-12">
      <div className="max-w-[1440px] mx-auto p-4 lg:p-6 space-y-6">
        {/* Hero Header */}
        <div className="bg-white border border-amber-200 rounded-[24px] p-4 sm:p-6 lg:p-7 shadow-sm relative overflow-hidden">
          <div className="absolute -right-16 -top-16 w-60 h-60 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
          <div className="relative z-10 flex flex-col xl:flex-row xl:items-center justify-between gap-6">
            <div className="flex flex-col sm:flex-row items-center gap-5 text-center sm:text-left">
              <div className="w-20 h-20 shrink-0 rounded-full bg-gradient-to-br from-orange-400 to-amber-500 p-[3px] shadow-sm flex items-center justify-center">
                <div className="w-full h-full bg-white rounded-full flex items-center justify-center text-4xl">
                  <Flame aria-hidden="true" className="size-8 text-orange-600" />
                </div>
              </div>
              <div>
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5 mb-1">
                  <h2 className="font-display text-3xl font-bold text-dark-900 leading-tight">
                    {data.currentStreak} Days Active
                  </h2>
                  <span
                    className={`text-[10px] font-bold uppercase tracking-widest px-2.5 py-0.5 rounded-full border ${
                      data.todayComplete
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : "bg-amber-50 text-amber-800 border-amber-200"
                    }`}
                  >
                    {data.todayComplete ? "✓ Today Complete" : "Today Pending (20 MCQs)"}
                  </span>
                </div>
                <p className="text-dark-500 text-sm font-medium">
                  {data.currentStreak > 0
                    ? "Consistency looks great! Complete 20 unique assessed MCQs daily before midnight IST."
                    : "A fresh start begins today. Solve 20 unique assessed MCQs to start your streak."}
                </p>
              </div>
            </div>

            {/* Last 7 Days Strip + CTA */}
            <div className="flex min-w-0 flex-col items-center gap-4 sm:flex-row">
              <div className="grid w-full max-w-75 grid-cols-7 gap-1.5 sm:gap-2">
                {weekStrip.map((d) => {
                  const done = dateSet.has(d);
                  const isToday = d === data.todayIST;
                  return (
                    <div key={d} className="text-center">
                      <p className="text-[10px] font-bold text-dark-400 mb-1">{weekdayShort(d)}</p>
                      <div
                        className={`mx-auto aspect-square w-full max-w-9 rounded-xl flex items-center justify-center text-xs font-bold border ${
                          done
                            ? "bg-orange-500 text-white border-orange-500"
                            : isToday
                            ? "bg-amber-50 text-amber-700 border-amber-300"
                            : "bg-dark-50 text-dark-400 border-dark-100"
                        }`}
                        title={d}
                      >
                        {done ? "✓" : "·"}
                      </div>
                    </div>
                  );
                })}
              </div>
              <Link
                href="/daily-practice"
                className="px-5 py-3 rounded-xl bg-primary-600 hover:bg-primary-700 text-white text-xs font-bold shadow-sm transition-colors whitespace-nowrap"
              >
                Start Daily 20 MCQs →
              </Link>
            </div>
          </div>
        </div>

        {/* Claimable Milestones Banner */}
        {data.readyToClaim.length > 0 && (
          <div className="bg-white border-2 border-orange-300 rounded-[24px] p-5 sm:p-6 shadow-sm flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-orange-50 border border-orange-200 text-orange-600 flex items-center justify-center shrink-0">
                <Gift className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-display font-bold text-lg text-dark-900">
                  {data.readyToClaim.length} Streak Milestone Reward{data.readyToClaim.length === 1 ? "" : "s"} Ready!
                </h3>
                <p className="text-xs text-dark-500 mt-0.5">
                  Claim +{readyTotalXp.toLocaleString("en-IN")} XP into your wallet and Net XP merit.
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={claimingKey !== null}
              onClick={() => handleClaim()}
              className="px-5 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold shadow-sm transition-colors"
            >
              {claimingKey === "all" ? "Claiming..." : `Claim All (+${readyTotalXp} XP)`}
            </button>
          </div>
        )}

        {/* Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className="bg-white border border-dark-100 rounded-[24px] p-5 shadow-sm flex items-center gap-4">
            <div className="w-12 h-12 bg-orange-50 rounded-xl flex items-center justify-center text-orange-500 text-2xl border border-orange-100">
              <Flame aria-hidden="true" className="size-5" />
            </div>
            <div>
              <p className="text-[10px] text-dark-400 font-bold uppercase tracking-widest">Current Streak</p>
              <p className="text-2xl font-black text-dark-900 mt-0.5">{data.currentStreak} Days</p>
            </div>
          </div>

          <div className="bg-white border border-dark-100 rounded-[24px] p-5 shadow-sm flex items-center gap-4">
            <div className="w-12 h-12 bg-amber-50 rounded-xl flex items-center justify-center text-amber-500 text-2xl border border-amber-100">
              <Crown aria-hidden="true" className="size-5" />
            </div>
            <div>
              <p className="text-[10px] text-dark-400 font-bold uppercase tracking-widest">Personal Best</p>
              <p className="text-2xl font-black text-dark-900 mt-0.5">{data.bestStreak} Days</p>
            </div>
          </div>

          <div className="bg-white border border-dark-100 rounded-[24px] p-5 shadow-sm flex items-center gap-4">
            <div className="w-12 h-12 bg-primary-50 rounded-xl flex items-center justify-center text-primary-600 text-2xl border border-primary-100">
              <ChartNoAxesColumnIncreasing aria-hidden="true" className="size-5" />
            </div>
            <div>
              <p className="text-[10px] text-dark-400 font-bold uppercase tracking-widest">30-Day Consistency</p>
              <p className="text-2xl font-black text-dark-900 mt-0.5">{data.consistencyScore}%</p>
            </div>
          </div>

          <div className="bg-white border border-dark-100 rounded-[24px] p-5 shadow-sm">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[10px] text-dark-400 font-bold uppercase tracking-widest">
                Next: {data.nextMilestone.threshold}-Day
              </span>
              <span className="font-black text-orange-600">+{data.nextMilestone.totalXp} XP</span>
            </div>
            <div className="w-full h-2 bg-dark-100 rounded-full overflow-hidden mt-3">
              <div
                className="h-full bg-gradient-to-r from-orange-500 to-amber-500 rounded-full"
                style={{ width: `${nextProgressPct}%` }}
              />
            </div>
            <p className="text-[11px] text-dark-500 font-medium mt-2">
              {daysToNext} more consecutive day{daysToNext === 1 ? "" : "s"} from current streak
            </p>
          </div>
        </div>

        {/* Main 2-Column Layout */}
        <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] gap-6">
          {/* Calendar + Rules */}
          <div className="space-y-6">
            <div className="bg-white border border-dark-100 rounded-[24px] p-6 shadow-sm">
              <div className="flex items-center justify-between pb-4 border-b border-dark-100 mb-4">
                <div>
                  <h3 className="font-display text-lg font-bold text-dark-900">Activity Calendar (IST)</h3>
                  <p className="text-xs text-dark-500">
                    {monthQualifyingCount} qualifying day{monthQualifyingCount === 1 ? "" : "s"} in {calTitle}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={resetToTodayMonth}
                  className="text-xs font-bold text-primary-600 hover:text-primary-700 bg-primary-50 px-3 py-1.5 rounded-xl border border-primary-100"
                >
                  Today
                </button>
              </div>

              <div className="flex items-center justify-between mb-4">
                <button
                  type="button"
                  onClick={() => changeMonth(-1)}
                  className="w-9 h-9 rounded-xl border border-dark-200 flex items-center justify-center hover:bg-dark-50 text-dark-700"
                  aria-label="Previous month"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-sm font-bold text-dark-900">{calTitle}</span>
                <button
                  type="button"
                  disabled={currentMonthPrefix >= todayMonthPrefix}
                  onClick={() => changeMonth(1)}
                  className="w-9 h-9 rounded-xl border border-dark-200 flex items-center justify-center hover:bg-dark-50 text-dark-700 disabled:opacity-40"
                  aria-label="Next month"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-bold text-dark-400 mb-2 uppercase">
                <div>Mon</div>
                <div>Tue</div>
                <div>Wed</div>
                <div>Thu</div>
                <div>Fri</div>
                <div>Sat</div>
                <div>Sun</div>
              </div>

              <div className="grid grid-cols-7 gap-1.5">
                {calendarCells.map((cell) =>
                  cell.day === null ? (
                    <div key={cell.key} className="aspect-square" />
                  ) : (
                    <div
                      key={cell.key}
                      className={`aspect-square rounded-xl flex items-center justify-center text-xs font-bold border ${
                        cell.done
                          ? "bg-orange-100 text-orange-800 border-orange-200"
                          : cell.future
                          ? "bg-white text-dark-300 border-transparent"
                          : "bg-dark-50 text-dark-500 border-dark-100"
                      } ${cell.isToday ? "ring-2 ring-orange-500 ring-inset" : ""}`}
                    >
                      {cell.day}
                    </div>
                  )
                )}
              </div>

              <div className="flex flex-wrap gap-4 mt-4 pt-3 border-t border-dark-100 text-xs text-dark-500">
                <span className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded bg-orange-100 border border-orange-300 inline-block" /> Qualifying day
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded bg-dark-50 border border-dark-200 inline-block" /> Missed
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded ring-2 ring-orange-500 inline-block" /> Today (IST)
                </span>
              </div>
            </div>

            <div className="bg-white border border-dark-100 rounded-[24px] p-6 shadow-sm space-y-3">
              <h3 className="font-display font-bold text-lg text-dark-900 flex items-center gap-2">
                <Flame className="w-5 h-5 text-orange-500" />
                How Streaks Work
              </h3>
              <ul className="space-y-2 text-xs text-dark-600 leading-relaxed">
                <li>• Complete at least <b>20 unique assessed MCQs</b> via Daily Practice or Practice before midnight IST.</li>
                <li>• Missing an IST day resets your current streak, but your <b>personal best and earned milestone eligibility never expire</b>.</li>
                <li>• Recurring rewards unlock every <b>7 days (+25 XP)</b> and every <b>30 days (+100 XP)</b> with no upper limit.</li>
                <li>• When multiples coincide (e.g. Day 210), <b>both milestones</b> are earned and claimed separately.</li>
              </ul>
              <Link
                href="/rewards?tab=rules"
                className="inline-block text-xs font-bold text-primary-600 hover:text-primary-700 pt-1"
              >
                View full XP rules →
              </Link>
            </div>
          </div>

          {/* Milestone Journey */}
          <div className="bg-white border border-dark-100 rounded-[24px] p-6 shadow-sm">
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-dark-100">
              <div>
                <h3 className="font-display text-lg font-bold text-dark-900">Milestone Journey</h3>
                <p className="text-xs text-dark-500 mt-0.5">
                  No finish line. Earn +25 XP every 7 days and +100 XP every 30 days.
                </p>
              </div>
              <span className="text-2xl font-black text-orange-600">∞</span>
            </div>

            <div className="flex flex-wrap gap-2 mt-4">
              {(
                [
                  ["all", "All milestones"],
                  ["ready", `Ready to claim (${data.readyToClaim.length})`],
                  ["claimed", `Claimed (${data.claimedIds.length})`],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setMFilter(id);
                    setLimit(8);
                  }}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors ${
                    mFilter === id
                      ? "bg-primary-600 text-white border-primary-600"
                      : "bg-white text-dark-600 border-dark-200 hover:border-primary-300"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="space-y-3 mt-4">
              {displayedMilestones.length === 0 ? (
                <p className="text-sm text-dark-400 text-center py-8">No milestones in this tab yet.</p>
              ) : (
                displayedMilestones.map((m) => {
                  const claimed = data.claimedIds.includes(m.id);
                  const canClaim = m.threshold <= data.bestStreak && !claimed;
                  const itemKey = `${m.family}:${m.threshold}`;
                  return (
                    <div
                      key={m.id}
                      className={`flex items-center gap-3 rounded-2xl border p-3.5 transition-colors ${
                        canClaim
                          ? "bg-orange-50/70 border-orange-300"
                          : claimed
                          ? "bg-emerald-50/40 border-emerald-200"
                          : "bg-white border-dark-100"
                      }`}
                    >
                      <div
                        className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 text-lg ${
                          claimed
                            ? "bg-emerald-100 text-emerald-700"
                            : canClaim
                            ? "bg-orange-100 text-orange-700"
                            : "bg-dark-50 text-dark-400"
                        }`}
                      >
                        {claimed ? <Check className="w-5 h-5" /> : canClaim ? <Sparkles className="w-5 h-5" /> : <Lock className="w-4 h-4" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-bold text-sm text-dark-900">{m.threshold}-day streak</p>
                        <p className="text-xs text-dark-500 mt-0.5">
                          {m.family === "weekly" ? "Weekly (7-day)" : "Monthly (30-day)"} milestone ·{" "}
                          <b className="text-orange-600">+{m.xp} XP</b>
                        </p>
                      </div>
                      {canClaim ? (
                        <button
                          type="button"
                          disabled={claimingKey !== null}
                          onClick={() => handleClaim({ family: m.family, threshold: m.threshold })}
                          className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold shadow-sm"
                        >
                          {claimingKey === itemKey ? "Claiming..." : "Claim"}
                        </button>
                      ) : (
                        <span
                          className={`text-xs font-bold ${
                            claimed ? "text-emerald-600" : "text-dark-400"
                          }`}
                        >
                          {claimed ? "Claimed" : "Locked"}
                        </span>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {mFilter === "all" && (
              <button
                type="button"
                onClick={() => setLimit((prev) => prev + 8)}
                className="w-full mt-4 py-2.5 rounded-xl border border-dark-200 text-xs font-bold text-primary-600 hover:bg-dark-50"
              >
                Show more milestones ↓
              </button>
            )}
          </div>
        </div>
      </div>

      {toast && (
        <div className="fixed bottom-24 lg:bottom-6 right-6 z-50 bg-dark-900 text-white text-xs font-bold px-4 py-3 rounded-2xl shadow-xl">
          {toast}
        </div>
      )}
    </div>
  );
}
