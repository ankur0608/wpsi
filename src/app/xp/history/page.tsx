"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, RefreshCw, Search, ShoppingBag } from "lucide-react";

interface LedgerTx {
  id: string;
  type: string;
  ruleId: string;
  title: string;
  amountXp: number;
  earnedXp: number;
  assessedPenaltyXp: number;
  balanceAfter: number;
  netXpAfter: number;
  dateLabel: string;
  istDate: string | null;
  reason: string | null;
  legacySample: boolean;
  occurredAt: string;
}

interface LedgerWallet {
  availableXp: number;
  totalEarnedXp: number;
  totalAssessedPenaltyXp: number;
  totalSpentXp: number;
  netXp: number;
  rank: string;
  rankIcon: string;
}

const FILTERS = [
  { id: "all", label: "All Events" },
  { id: "reward", label: "Rewards" },
  { id: "penalty", label: "Penalties" },
  { id: "purchase", label: "Store Purchases" },
  { id: "correction", label: "Adjustments" },
  { id: "neutral", label: "Neutral (0 XP)" },
];

export default function XpHistoryPage() {
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [wallet, setWallet] = useState<LedgerWallet | null>(null);
  const [transactions, setTransactions] = useState<LedgerTx[]>([]);
  const [loading, setLoading] = useState(true);

  const loadHistory = useCallback(async (typeParam: string, qParam: string) => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (typeParam && typeParam !== "all") params.set("type", typeParam);
      if (qParam.trim()) params.set("q", qParam.trim());
      const res = await fetch(`/api/rewards/history?${params.toString()}`, { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          setWallet(json.data.wallet);
          setTransactions(json.data.transactions || []);
        }
      }
    } catch (e) {
      console.error("Failed to fetch ledger history:", e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      loadHistory(filter, search);
    }, 150);
    return () => clearTimeout(t);
  }, [filter, search, loadHistory]);

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <Link
            href="/xp"
            className="w-10 h-10 rounded-xl bg-white border border-dark-200 hover:bg-dark-50 flex items-center justify-center text-dark-700 shrink-0"
            title="Back to Merit XP"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="text-2xl font-black text-dark-900 font-display tracking-tight">
              XP Audit Ledger
            </h1>
            <p className="text-sm text-dark-500">
              Immutable wallet &amp; Net Merit history across rewards, assessed penalties, and XP Store redemptions.
            </p>
          </div>
        </div>
        <Link
          href="/rewards"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white text-xs font-bold transition-colors self-start sm:self-auto"
        >
          <ShoppingBag className="w-4 h-4" />
          Open XP Store
        </Link>
      </div>

      {/* Summary Strip */}
      {wallet && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          <div className="p-4 rounded-2xl bg-primary-50/70 border border-primary-100">
            <div className="text-[11px] font-bold uppercase text-primary-700">Available Wallet</div>
            <div className="text-xl font-black text-dark-900 font-display mt-1 tabular-nums">
              {wallet.availableXp.toLocaleString()} XP
            </div>
          </div>
          <div className="p-4 rounded-2xl bg-white border border-dark-100">
            <div className="text-[11px] font-bold uppercase text-dark-500">Net Merit</div>
            <div className="text-xl font-black text-dark-900 font-display mt-1 tabular-nums">
              {wallet.netXp.toLocaleString()} XP
            </div>
          </div>
          <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-100">
            <div className="text-[11px] font-bold uppercase text-emerald-700">Total Earned</div>
            <div className="text-xl font-black text-emerald-700 font-display mt-1 tabular-nums">
              +{wallet.totalEarnedXp.toLocaleString()} XP
            </div>
          </div>
          <div className="p-4 rounded-2xl bg-rose-50/70 border border-rose-100">
            <div className="text-[11px] font-bold uppercase text-rose-700">Assessed Penalties</div>
            <div className="text-xl font-black text-rose-700 font-display mt-1 tabular-nums">
              -{wallet.totalAssessedPenaltyXp.toLocaleString()} XP
            </div>
          </div>
          <div className="p-4 rounded-2xl bg-white border border-dark-100">
            <div className="text-[11px] font-bold uppercase text-dark-500">Redeemed</div>
            <div className="text-xl font-black text-dark-900 font-display mt-1 tabular-nums">
              {wallet.totalSpentXp.toLocaleString()} XP
            </div>
          </div>
        </div>
      )}

      {/* Filter & Search Bar */}
      <div className="bg-white rounded-[24px] border border-dark-100 shadow-sm p-4 sm:p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${
                  filter === f.id
                    ? "bg-dark-900 text-white"
                    : "bg-dark-50 text-dark-600 hover:bg-dark-100 border border-dark-100"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1 md:w-64">
              <Search className="w-4 h-4 text-dark-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search title, rule, reason..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-dark-200 bg-dark-50/50 text-xs font-medium text-dark-900 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
              />
            </div>
            <button
              type="button"
              onClick={() => loadHistory(filter, search)}
              className="p-2.5 rounded-xl border border-dark-200 bg-white hover:bg-dark-50 text-dark-600"
              title="Refresh"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>

        {/* Ledger Rows */}
        {loading ? (
          <div className="space-y-2.5 py-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-16 rounded-2xl bg-dark-50 animate-pulse" />
            ))}
          </div>
        ) : transactions.length === 0 ? (
          <div className="py-12 text-center space-y-2">
            <div className="text-sm font-bold text-dark-800">No ledger transactions match your filter</div>
            <p className="text-xs text-dark-500">
              Complete Daily 20-MCQ challenges, Weekly Mocks, or redeem XP Store packs to populate your ledger.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-dark-100">
            {transactions.map((tx) => {
              const walletClipped =
                tx.type === "penalty" && tx.assessedPenaltyXp > Math.abs(tx.amountXp);
              const displayNet =
                tx.type === "penalty"
                  ? -tx.assessedPenaltyXp
                  : tx.type === "reward"
                  ? tx.earnedXp
                  : tx.amountXp;
              const pillColor =
                tx.type === "reward"
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                  : tx.type === "penalty"
                  ? "bg-rose-50 text-rose-700 border-rose-200"
                  : tx.type === "purchase"
                  ? "bg-primary-50 text-primary-700 border-primary-200"
                  : tx.type === "correction"
                  ? "bg-amber-50 text-amber-800 border-amber-200"
                  : "bg-dark-50 text-dark-600 border-dark-200";

              return (
                <div
                  key={tx.id}
                  className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-dark-900">{tx.title}</span>
                      <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${pillColor}`}>
                        {tx.type}
                      </span>
                      <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-dark-50 text-dark-500 border border-dark-100">
                        {tx.ruleId}
                      </span>
                      {tx.legacySample && (
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                          Migrated balance
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-dark-500 flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span>{tx.dateLabel}</span>
                      {tx.istDate && <span>IST {tx.istDate}</span>}
                      {tx.reason && <span className="text-dark-600">· {tx.reason}</span>}
                    </div>
                    {walletClipped && (
                      <div className="text-xs text-rose-700 font-semibold">
                        Assessed penalty: -{tx.assessedPenaltyXp} XP (Wallet deducted {tx.amountXp} XP due to 0 XP floor)
                      </div>
                    )}
                  </div>

                  <div className="flex sm:flex-col items-baseline sm:items-end justify-between gap-1 shrink-0">
                    <div
                      className={`text-base font-black font-display tabular-nums ${
                        displayNet > 0
                          ? "text-emerald-600"
                          : displayNet < 0
                          ? "text-rose-600"
                          : "text-dark-500"
                      }`}
                    >
                      {displayNet > 0 ? `+${displayNet}` : displayNet} XP
                      {tx.type === "purchase" && (
                        <span className="text-[11px] font-semibold text-dark-500 ml-1.5">(Wallet only)</span>
                      )}
                    </div>
                    <div className="text-[11px] text-dark-400 font-semibold tabular-nums">
                      Wallet: {tx.balanceAfter.toLocaleString()} XP · Merit: {tx.netXpAfter.toLocaleString()} XP
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
