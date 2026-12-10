"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import XpRankIcon from "@/components/XpRankIcon";
import { useUser } from "@/context/UserContext";
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Crown,
  Flame,
  History,
  Info,
  ShieldAlert,
  ShoppingBag,
  Sparkles,
  Target,
  TrendingUp,
} from "lucide-react";

interface XpSource {
  name: string;
  xp: number;
  percentage: number;
  color: string;
}

interface XpLevelRow {
  lvl: number;
  name: string;
  min: number;
  max: number | null;
}

interface RecentLedgerItem {
  id: string;
  title: string;
  date: string;
  istDate: string | null;
  type: string;
  ruleId: string;
  xp: number;
  walletDeltaXp: number;
  assessedPenaltyXp: number;
}

interface XpPayload {
  user: {
    name?: string;
    xp: number;
    netXp: number;
    availableXp: number;
    totalEarnedXp: number;
    totalAssessedPenaltyXp: number;
    totalWalletDeductedPenaltyXp: number;
    totalSpentXp: number;
    level: number;
    streak: number;
    bestStreak: number;
    consistencyScore: number;
    rank: string;
    levelMin: number;
    levelMax: number;
    progressPercentage: number;
    championProgress: number;
  };
  analytics: {
    todayXP: number;
    weeklyXP: number;
    monthlyXP: number;
    averageDayXP: number;
    averageWeekXP: number;
    highestDayXP: number;
  };
  dailyChallenge: {
    committedToday: boolean;
    commitmentStatus: string | null;
    completedToday: boolean;
  };
  streaks: {
    currentStreak: number;
    bestStreak: number;
    consistencyScore: number;
    readyToClaim: Array<{ id: string; family: string; threshold: number; xp: number }>;
    todayComplete: boolean;
    todayMcqs: number;
    targetDailyMcqs: number;
  };
  championCap: {
    status: string;
    metCount: number;
    eligible: boolean;
    checks: Array<{ key: string; label: string; target: string; current: string; met: boolean }>;
  };
  recentHistory: RecentLedgerItem[];
  sources: XpSource[];
  levels: XpLevelRow[];
}

export default function XpPage() {
  const { refreshUser } = useUser();
  const [data, setData] = useState<XpPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [committing, setCommitting] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const loadXp = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/user/xp", { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        if (json.success) {
          setData(json.data);
        }
      }
    } catch (e) {
      console.error("Failed to fetch XP data:", e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadXp();
  }, [loadXp]);

  const handleCommitToday = async () => {
    try {
      setCommitting(true);
      setFeedback(null);
      const res = await fetch("/api/rewards/commitment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ kind: "err", text: json.error || "Could not lock daily commitment." });
        return;
      }
      setFeedback({
        kind: "ok",
        text: "Daily challenge commitment locked for today (IST). Complete 20 MCQs before midnight to avoid the -5 XP commitment penalty.",
      });
      await Promise.all([loadXp(), refreshUser()]);
    } catch {
      setFeedback({ kind: "err", text: "Network error while locking commitment." });
    } finally {
      setCommitting(false);
    }
  };

  if (loading || !data) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-44 rounded-[24px] bg-white border border-dark-100" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="h-48 rounded-[24px] bg-white border border-dark-100" />
          <div className="h-48 rounded-[24px] bg-white border border-dark-100" />
          <div className="h-48 rounded-[24px] bg-white border border-dark-100" />
        </div>
        <div className="h-64 rounded-[24px] bg-white border border-dark-100" />
      </div>
    );
  }

  const { user, analytics, dailyChallenge, streaks, championCap, recentHistory, sources, levels } = data;
  const currentLvl = levels.find((l) => l.lvl === user.level) || levels[0];
  const nextLvl = levels.find((l) => l.lvl === user.level + 1) || null;
  const dailyPct = Math.min(
    100,
    Math.round(((streaks?.todayMcqs ?? 0) / Math.max(1, streaks?.targetDailyMcqs ?? 20)) * 100)
  );
  const pointsToNextRank = nextLvl ? Math.max(0, nextLvl.min - user.netXp) : 0;

  return (
    <div className="space-y-6 pb-8">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-dark-900 font-display tracking-tight flex flex-wrap items-center gap-2.5">
            <span>Merit XP &amp; Wallet</span>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full bg-primary-50 text-primary-700 border border-primary-100">
              <XpRankIcon rank={user.rank} className="size-3.5 shrink-0" /> {user.rank}
            </span>
          </h1>
          <p className="text-sm text-dark-500 mt-1">
            Net Merit XP drives your Rank &amp; Champion Cap progress. Available Store XP can be redeemed in the XP Store without reducing Merit Rank.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/rewards"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white text-xs font-bold shadow-sm transition-colors"
          >
            <ShoppingBag className="w-4 h-4" />
            XP Store ({user.availableXp.toLocaleString()} XP)
          </Link>
          <Link
            href="/xp/history"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-dark-50 text-dark-800 border border-dark-200 text-xs font-bold transition-colors"
          >
            <History className="w-4 h-4 text-dark-500" />
            Full Ledger
          </Link>
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-2xl border px-4 py-3 text-sm font-medium flex items-start gap-2.5 ${
            feedback.kind === "ok"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          {feedback.kind === "ok" ? (
            <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
          ) : (
            <ShieldAlert className="w-4 h-4 mt-0.5 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Hero Merit & Wallet Card */}
      <div className="bg-white rounded-[24px] border border-dark-100 shadow-sm p-6 sm:p-8 relative overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-primary-50 border border-primary-100 flex items-center justify-center text-2xl">
                <XpRankIcon rank={user.rank} className="size-7" />
              </div>
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-primary-600">
                  Rank {user.level} of {levels.length} · Global Account Merit
                </div>
                <h2 className="text-2xl font-black text-dark-900 font-display">{user.rank}</h2>
              </div>
            </div>

            <div className="flex items-baseline gap-3">
              <span className="text-4xl font-black text-dark-900 font-display tabular-nums">
                {user.netXp.toLocaleString()}
              </span>
              <span className="text-sm font-bold text-dark-500">Net Merit XP</span>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-dark-600">
                  {nextLvl
                    ? `Progress to ${nextLvl.name} (${nextLvl.min.toLocaleString()} XP)`
                    : "Highest Merit Rank Achieved"}
                </span>
                <span className="text-primary-600">
                  {nextLvl ? `${pointsToNextRank.toLocaleString()} XP left` : `${user.progressPercentage}%`}
                </span>
              </div>
              <div className="h-3 rounded-full bg-dark-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-primary-600 transition-all duration-500"
                  style={{ width: `${Math.min(100, Math.max(0, user.progressPercentage))}%` }}
                />
              </div>
              <div className="flex justify-between text-[11px] text-dark-400 font-semibold">
                <span>
                  {currentLvl?.name}: {user.levelMin.toLocaleString()} XP
                </span>
                <span>
                  {nextLvl
                    ? `${nextLvl.name}: ${nextLvl.min.toLocaleString()} XP`
                    : `${(user.levelMin || 10000).toLocaleString()}+ Champion Threshold`}
                </span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 grid grid-cols-2 gap-3.5">
            <Link
              href="/rewards"
              className="p-4 rounded-2xl bg-primary-50/70 border border-primary-100 hover:border-primary-300 transition-colors"
            >
              <div className="text-[11px] font-bold uppercase tracking-wider text-primary-700">
                Available Store XP
              </div>
              <div className="text-2xl font-black text-dark-900 font-display mt-1 tabular-nums">
                {user.availableXp.toLocaleString()}
              </div>
              <div className="text-[11px] text-primary-700 font-semibold mt-1 inline-flex items-center gap-1">
                Redeem resources <ArrowRight className="w-3 h-3" />
              </div>
            </Link>

            <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-100">
              <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                Total Earned XP
              </div>
              <div className="text-2xl font-black text-emerald-700 font-display mt-1 tabular-nums">
                +{user.totalEarnedXp.toLocaleString()}
              </div>
              <div className="text-[11px] text-dark-500 font-medium mt-1">Cumulative rewarded XP</div>
            </div>

            <div className="p-4 rounded-2xl bg-rose-50/70 border border-rose-100">
              <div className="text-[11px] font-bold uppercase tracking-wider text-rose-700">
                Assessed Penalties
              </div>
              <div className="text-2xl font-black text-rose-700 font-display mt-1 tabular-nums">
                -{user.totalAssessedPenaltyXp.toLocaleString()}
              </div>
              <div className="text-[11px] text-dark-500 font-medium mt-1">
                {user.totalAssessedPenaltyXp !== user.totalWalletDeductedPenaltyXp
                  ? `Wallet deducted: -${user.totalWalletDeductedPenaltyXp.toLocaleString()} (floor 0)`
                  : "Applied to Net Merit & Wallet"}
              </div>
            </div>

            <Link
              href="/rewards?tab=library"
              className="p-4 rounded-2xl bg-dark-50 border border-dark-100 hover:border-dark-200 transition-colors"
            >
              <div className="text-[11px] font-bold uppercase tracking-wider text-dark-500">
                Store Redeemed
              </div>
              <div className="text-2xl font-black text-dark-900 font-display mt-1 tabular-nums">
                {user.totalSpentXp.toLocaleString()} XP
              </div>
              <div className="text-[11px] text-dark-600 font-semibold mt-1 inline-flex items-center gap-1">
                Open My Library <ArrowRight className="w-3 h-3" />
              </div>
            </Link>
          </div>
        </div>
      </div>

      {/* Action Cards: Daily Goal + Streaks + Champion Cap */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Daily 20-MCQ Card */}
        <div className="bg-white rounded-[24px] border border-dark-100 shadow-sm p-6 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-9 h-9 rounded-xl bg-primary-50 text-primary-600 flex items-center justify-center">
                  <Target className="w-5 h-5" />
                </span>
                <div>
                  <h3 className="text-sm font-black text-dark-900 font-display">Daily 20-MCQ Goal</h3>
                  <p className="text-[11px] text-dark-500">IST calendar day · +10 to +40 XP</p>
                </div>
              </div>
              <span
                className={`text-[11px] font-bold px-2.5 py-1 rounded-full border ${
                  dailyChallenge.completedToday || streaks.todayComplete
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : dailyChallenge.committedToday
                    ? "bg-amber-50 text-amber-700 border-amber-200"
                    : "bg-dark-50 text-dark-600 border-dark-200"
                }`}
              >
                {dailyChallenge.completedToday
                  ? "Quiz Done"
                  : streaks.todayComplete
                  ? "20 MCQs Met"
                  : dailyChallenge.committedToday
                  ? "Committed"
                  : "Optional"}
              </span>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-dark-600">Today&apos;s unique eligible MCQs</span>
                <span className="text-dark-900 tabular-nums">
                  {streaks.todayMcqs} / {streaks.targetDailyMcqs}
                </span>
              </div>
              <div className="h-2.5 rounded-full bg-dark-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-primary-600 transition-all"
                  style={{ width: `${dailyPct}%` }}
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/daily-practice"
              className="flex-1 text-center px-3.5 py-2.5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white text-xs font-bold transition-colors"
            >
              {dailyChallenge.completedToday ? "Review Daily Quiz" : "Play Daily Challenge"}
            </Link>
            {!dailyChallenge.completedToday && !dailyChallenge.committedToday && (
              <button
                type="button"
                onClick={handleCommitToday}
                disabled={committing}
                className="px-3.5 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-bold transition-colors disabled:opacity-60"
              >
                {committing ? "Locking..." : "Commit Today"}
              </button>
            )}
          </div>
        </div>

        {/* Streak & Milestones Card */}
        <div className="bg-white rounded-[24px] border border-dark-100 shadow-sm p-6 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                  <Flame className="w-5 h-5" />
                </span>
                <div>
                  <h3 className="text-sm font-black text-dark-900 font-display">Daily Streak</h3>
                  <p className="text-[11px] text-dark-500">20 unique MCQs / IST day</p>
                </div>
              </div>
              {(streaks.readyToClaim?.length ?? 0) > 0 && (
                <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                  {streaks.readyToClaim.length} Claimable
                </span>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2 pt-1">
              <div className="p-2.5 rounded-xl bg-dark-50 border border-dark-100 text-center">
                <div className="text-lg font-black text-dark-900 tabular-nums">{user.streak}d</div>
                <div className="text-[10px] font-bold text-dark-500 uppercase">Current</div>
              </div>
              <div className="p-2.5 rounded-xl bg-dark-50 border border-dark-100 text-center">
                <div className="text-lg font-black text-dark-900 tabular-nums">{user.bestStreak}d</div>
                <div className="text-[10px] font-bold text-dark-500 uppercase">Best</div>
              </div>
              <div className="p-2.5 rounded-xl bg-dark-50 border border-dark-100 text-center">
                <div className="text-lg font-black text-primary-700 tabular-nums">
                  {user.consistencyScore}%
                </div>
                <div className="text-[10px] font-bold text-dark-500 uppercase">30d Score</div>
              </div>
            </div>
          </div>

          <Link
            href="/streaks"
            className="w-full text-center px-4 py-2.5 rounded-xl bg-dark-900 hover:bg-dark-800 text-white text-xs font-bold transition-colors inline-flex items-center justify-center gap-1.5"
          >
            {(streaks.readyToClaim?.length ?? 0) > 0 ? "Claim Streak Milestones" : "View Streaks & Calendar"}
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* Champion Cap Card */}
        <div className="bg-white rounded-[24px] border border-dark-100 shadow-sm p-6 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                  <Crown className="w-5 h-5" />
                </span>
                <div>
                  <h3 className="text-sm font-black text-dark-900 font-display">Champion Cap</h3>
                  <p className="text-[11px] text-dark-500">Real Merit Milestone Reward</p>
                </div>
              </div>
              <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-dark-50 text-dark-700 border border-dark-200 capitalize">
                {championCap.status.replace(/_/g, " ")}
              </span>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-dark-600">Qualification checklist</span>
                <span className="text-dark-900">
                  {championCap.metCount} / {championCap.checks.length} met
                </span>
              </div>
              <div className="h-2.5 rounded-full bg-dark-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-amber-500 transition-all"
                  style={{
                    width: `${Math.round(
                      (championCap.metCount / Math.max(1, championCap.checks.length)) * 100
                    )}%`,
                  }}
                />
              </div>
              <p className="text-[11px] text-dark-500">
                Spending XP in the store does not lower your {user.netXp.toLocaleString()} Net Merit XP progress.
              </p>
            </div>
          </div>

          <Link
            href="/rewards?tab=champion"
            className="w-full text-center px-4 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-bold transition-colors inline-flex items-center justify-center gap-1.5"
          >
            Open Champion Checklist <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Analytics Row */}
      <div className="bg-white rounded-[24px] border border-dark-100 shadow-sm p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-primary-600" />
            <h2 className="text-base font-black text-dark-900 font-display">Merit XP Analytics</h2>
          </div>
          <span className="text-xs text-dark-400 font-semibold">Based on Net Merit ledger events</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {[
            { label: "Today (IST)", val: analytics.todayXP },
            { label: "Last 7 Days", val: analytics.weeklyXP },
            { label: "Last 30 Days", val: analytics.monthlyXP },
            { label: "Daily Average", val: analytics.averageDayXP },
            { label: "Best Day Net", val: analytics.highestDayXP },
          ].map((stat) => (
            <div key={stat.label} className="p-3.5 rounded-2xl bg-dark-50 border border-dark-100">
              <div className="text-[11px] font-bold text-dark-500">{stat.label}</div>
              <div
                className={`text-xl font-black font-display mt-1 tabular-nums ${
                  stat.val >= 0 ? "text-dark-900" : "text-rose-600"
                }`}
              >
                {stat.val > 0 ? `+${stat.val}` : stat.val} XP
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Sources + Recent History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white rounded-[24px] border border-dark-100 shadow-sm p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-primary-600" />
            <h2 className="text-base font-black text-dark-900 font-display">Reward Sources</h2>
          </div>
          {sources.length === 0 ? (
            <div className="text-sm text-dark-500 py-8 text-center">
              Complete a Daily 20-MCQ Challenge, Weekly Mock, or Streak Milestone to see your XP breakdown.
            </div>
          ) : (
            <div className="space-y-3.5">
              {sources.map((src) => (
                <div key={src.name} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-dark-700">{src.name}</span>
                    <span className="text-dark-900 tabular-nums">
                      +{src.xp.toLocaleString()} XP ({src.percentage}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-dark-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${src.color}`}
                      style={{ width: `${Math.min(100, Math.max(4, src.percentage))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-7 bg-white rounded-[24px] border border-dark-100 shadow-sm p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-primary-600" />
              <h2 className="text-base font-black text-dark-900 font-display">Recent XP Ledger</h2>
            </div>
            <Link href="/xp/history" className="text-xs font-bold text-primary-600 hover:text-primary-700">
              View All →
            </Link>
          </div>
          {recentHistory.length === 0 ? (
            <div className="text-sm text-dark-500 py-8 text-center">
              No XP ledger activity recorded yet.
            </div>
          ) : (
            <div className="divide-y divide-dark-100">
              {recentHistory.map((item) => {
                const clipped =
                  item.type === "penalty" && item.assessedPenaltyXp > Math.abs(item.walletDeltaXp);
                const badgeClass =
                  item.type === "reward"
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : item.type === "penalty"
                    ? "bg-rose-50 text-rose-700 border-rose-200"
                    : item.type === "purchase"
                    ? "bg-primary-50 text-primary-700 border-primary-200"
                    : item.type === "correction"
                    ? "bg-amber-50 text-amber-800 border-amber-200"
                    : "bg-dark-50 text-dark-600 border-dark-200";
                return (
                  <div key={item.id} className="py-3 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-dark-900 truncate">{item.title}</div>
                      <div className="flex flex-wrap items-center gap-2 mt-0.5 text-[11px] text-dark-500">
                        <span className={`px-2 py-0.5 rounded-full border font-semibold ${badgeClass}`}>
                          {item.type}
                        </span>
                        <span>{item.istDate || new Date(item.date).toLocaleDateString()}</span>
                        {clipped && (
                          <span className="text-rose-600 font-semibold">
                            Assessed: -{item.assessedPenaltyXp} XP (wallet floor 0)
                          </span>
                        )}
                      </div>
                    </div>
                    <div
                      className={`text-sm font-black tabular-nums shrink-0 ${
                        item.xp > 0
                          ? "text-emerald-600"
                          : item.xp < 0
                          ? "text-rose-600"
                          : "text-dark-500"
                      }`}
                    >
                      {item.xp > 0 ? `+${item.xp}` : item.xp} XP
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* 6 Merit Ranks */}
      <div className="bg-white rounded-[24px] border border-dark-100 shadow-sm p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Award className="w-5 h-5 text-amber-500" />
            <h2 className="text-base font-black text-dark-900 font-display">Merit Ranks (Net XP)</h2>
          </div>
          <span className="text-xs text-dark-500 font-medium">6 global progression tiers</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {levels.map((l) => {
            const isCurrent = l.lvl === user.level;
            const rangeText =
              l.max === null
                ? `${l.min.toLocaleString()}+ Net XP`
                : `${l.min.toLocaleString()} – ${l.max.toLocaleString()} Net XP`;
            return (
              <div
                key={l.lvl}
                className={`p-4 rounded-2xl border flex items-center justify-between gap-3 ${
                  isCurrent
                    ? "bg-primary-50/70 border-primary-300 ring-1 ring-primary-200"
                    : "bg-dark-50/60 border-dark-100"
                }`}
              >
                <div className="flex items-center gap-3">
                  <XpRankIcon rank={l.name} className="size-5 shrink-0" />
                  <div>
                    <div className="text-xs font-bold text-dark-500">Rank {l.lvl}</div>
                    <div className="text-sm font-black text-dark-900 font-display">{l.name}</div>
                  </div>
                </div>
                <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-white border border-dark-100 text-dark-700">
                  {rangeText}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* XP Rules Policy Reference */}
      <div className="bg-white rounded-[24px] border border-dark-100 shadow-sm p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Info className="w-4 h-4 text-primary-600" />
            <h2 className="text-base font-black text-dark-900 font-display">Official XP Policy Summary</h2>
          </div>
          <Link href="/rewards?tab=rules" className="text-xs font-bold text-primary-600 hover:text-primary-700">
            Detailed Store &amp; Cap Rules →
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="p-4 rounded-2xl bg-emerald-50/60 border border-emerald-100 space-y-2">
            <div className="font-black text-emerald-900 uppercase tracking-wider text-[11px]">
              Earning Merit &amp; Store XP
            </div>
            <ul className="space-y-1.5 text-dark-700 font-medium">
              <li>• <strong>Daily 20-MCQ Challenge</strong>: +10 base; ≥80% → +20; ≥90% → +30; ≥95% → +40 total (non-cumulative, IST day).</li>
              <li>• <strong>Designated Weekly Mock</strong>: +25 base + +30 bonus at ≥90% (+55 total, once per IST ISO week).</li>
              <li>• <strong>Streak Milestones</strong>: +25 XP every 7 days &amp; +100 XP every 30 days (claimable on Streaks page).</li>
              <li>• <strong>Subject Completion</strong>: +50 XP once per completed syllabus subject.</li>
            </ul>
          </div>

          <div className="p-4 rounded-2xl bg-rose-50/60 border border-rose-100 space-y-2">
            <div className="font-black text-rose-900 uppercase tracking-wider text-[11px]">
              Penalties &amp; Protections
            </div>
            <ul className="space-y-1.5 text-dark-700 font-medium">
              <li>• <strong>Daily Challenge Low Score</strong>: 25%–39.99% → -10 XP penalty (+10 base still recorded); &lt;25% → -20 XP penalty.</li>
              <li>• <strong>Weekly Mock &lt;40%</strong>: +25 base &amp; -25 penalty (net 0).</li>
              <li>• <strong>Missed Daily Commitment</strong>: -5 XP; <strong>7-Day Inactivity</strong>: -25 XP; <strong>Confirmed Cheating</strong>: -100 XP.</li>
              <li>• <strong>Wallet Protection</strong>: Wallet balance never drops below 0 XP; Store purchases never lower Net Merit XP.</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
