"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import XpRankIcon from "@/components/XpRankIcon";
import { useUser } from "@/context/UserContext";
import {
  BookOpen,
  ClipboardCheck,
  ClipboardList,
  Flame,
  FolderOpen,
  GraduationCap,
  LibraryBig,
  PackageOpen,
  Target,
  Zap,
  type LucideIcon,
  Check,
  CheckCircle2,
  Coins,
  Gift,
  HelpCircle,
  Lock,
  Search,
  ShieldAlert,
  Sparkles,
  Trophy,
  X,
} from "lucide-react";

type RewardsTab = "store" | "library" | "champion" | "rules";

interface ProductItem {
  id: string;
  slug: string;
  category: string;
  categoryLabel: string;
  title: string;
  subtitle: string;
  description: string;
  costXp: number;
  tag: string;
  theme: string;
  metadata: string;
  includedSlugs: string[];
  targetUrl?: string | null;
  owned: boolean;
}

interface LibraryItem {
  entitlementId: string;
  source: string;
  costXpPaid: number;
  unlockedAt: string;
  product: ProductItem;
}

const productIcons: Record<string, LucideIcon> = {
  "quick-revision-notes": BookOpen,
  "subject-notes-complete": LibraryBig,
  "premium-notes-pack": FolderOpen,
  "full-mock-test": ClipboardCheck,
  "five-mock-test-bundle": Target,
  "topic-practice-pack": Zap,
  "wpsi-starter-bundle": GraduationCap,
  "wpsi-complete-prep-bundle": Trophy,
  "previous-year-questions": ClipboardList,
};

const categoryIcons: Record<string, LucideIcon> = {
  notes: BookOpen,
  subjects: BookOpen,
  "mock-tests": ClipboardCheck,
  practice: Target,
  bundles: PackageOpen,
};

const dialogPanelClass =
  "max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-3xl border border-dark-100 bg-white p-4 shadow-2xl sm:p-6";

function RewardsContent() {
  const searchParams = useSearchParams();
  const { refreshUser } = useUser();

  const initialTab = (searchParams.get("tab") as RewardsTab) || "store";
  const [activeTab, setActiveTab] = useState<RewardsTab>(
    ["store", "library", "champion", "rules"].includes(initialTab) ? initialTab : "store"
  );

  useEffect(() => {
    const t = searchParams.get("tab") as RewardsTab | null;
    if (t && ["store", "library", "champion", "rules"].includes(t)) {
      setActiveTab(t);
    }
  }, [searchParams]);

  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState<any>(null);
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [categories, setCategories] = useState<Array<{ id: string; label: string }>>([]);
  const [library, setLibrary] = useState<LibraryItem[]>([]);

  // Store filters
  const [category, setCategory] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [sortBy, setSortBy] = useState<"default" | "low" | "high" | "name">("default");
  const [affordableOnly, setAffordableOnly] = useState(false);

  // Modals & action feedback
  const [confirmProduct, setConfirmProduct] = useState<ProductItem | null>(null);
  const [shortfallProduct, setShortfallProduct] = useState<ProductItem | null>(null);
  const [viewResource, setViewResource] = useState<ProductItem | null>(null);
  const [showCapModal, setShowCapModal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" | "info" } | null>(null);

  const showToast = useCallback((message: string, type: "success" | "error" | "info" = "info") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  }, []);

  const loadAll = useCallback(async () => {
    try {
      const [sumRes, catRes, libRes] = await Promise.all([
        fetch("/api/rewards/summary", { cache: "no-store" }),
        fetch("/api/rewards/catalog", { cache: "no-store" }),
        fetch("/api/rewards/library", { cache: "no-store" }),
      ]);

      if (sumRes.ok) {
        const sJson = await sumRes.json();
        if (sJson.success) setSummary(sJson.data);
      }
      if (catRes.ok) {
        const cJson = await catRes.json();
        if (cJson.success) {
          setProducts(cJson.data.products || []);
          setCategories(cJson.data.categories || []);
        }
      }
      if (libRes.ok) {
        const lJson = await libRes.json();
        if (lJson.success) setLibrary(lJson.data || []);
      }
    } catch (err) {
      console.error("Failed to load rewards data", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const availableXp: number = summary?.wallet?.availableXp ?? 0;
  const netXp: number = summary?.wallet?.netXp ?? 0;
  const totalEarned: number = summary?.wallet?.totalEarnedXp ?? 0;
  const totalSpent: number = summary?.wallet?.totalSpentXp ?? 0;
  const totalAssessedPenalties: number = summary?.wallet?.totalAssessedPenaltyXp ?? 0;
  const rankName: string = summary?.wallet?.rank ?? "Beginner";
  const championPct: number = summary?.wallet?.championProgress ?? 0;

  const filteredProducts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const list = products.filter((p) => {
      const catOk = category === "all" || p.category === category;
      const affordOk = !affordableOnly || (!p.owned && p.costXp <= availableXp);
      const queryOk =
        !q ||
        [p.title, p.subtitle, p.description, p.categoryLabel, p.metadata]
          .join(" ")
          .toLowerCase()
          .includes(q);
      return catOk && affordOk && queryOk;
    });

    if (sortBy === "low") list.sort((a, b) => a.costXp - b.costXp);
    else if (sortBy === "high") list.sort((a, b) => b.costXp - a.costXp);
    else if (sortBy === "name") list.sort((a, b) => a.title.localeCompare(b.title));

    return list;
  }, [products, category, affordableOnly, availableXp, searchTerm, sortBy]);

  const handleRedeemConfirm = async () => {
    if (!confirmProduct || busy) return;
    setBusy(true);
    try {
      const res = await fetch("/api/rewards/redeem", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: confirmProduct.id, expectedCostXp: confirmProduct.costXp }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Redemption failed", "error");
        if ([404, 409, 503].includes(res.status)) {
          setConfirmProduct(null);
          await loadAll();
        }
      } else {
        const unlocked: ProductItem = json.data.product;
        setConfirmProduct(null);
        await loadAll();
        await refreshUser();
        setViewResource({ ...unlocked, owned: true });
        showToast(`Unlocked "${unlocked.title}" and added to My Library!`, "success");
      }
    } catch {
      showToast("Network error while redeeming reward", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleCapClaim = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const res = await fetch("/api/rewards/cap/claim", { method: "POST" });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Failed to submit claim", "error");
      } else {
        setShowCapModal(false);
        await loadAll();
        showToast("Champion Cap claim submitted for admin review!", "success");
      }
    } catch {
      showToast("Network error submitting cap claim", "error");
    } finally {
      setBusy(false);
    }
  };

  const capStatusLabels: Record<string, { label: string; cls: string }> = {
    not_submitted: { label: "Not submitted", cls: "bg-dark-100 text-dark-600 border-dark-200" },
    pending_review: { label: "Pending review", cls: "bg-amber-50 text-amber-700 border-amber-200" },
    approved: { label: "Approved", cls: "bg-primary-50 text-primary-700 border-primary-200" },
    rejected: { label: "Rejected", cls: "bg-rose-50 text-rose-700 border-rose-200" },
    distributed: { label: "Distributed", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  };

  const themeIconStyles: Record<string, string> = {
    blue: "bg-primary-50 border-primary-100 text-primary-600",
    violet: "bg-purple-50 border-purple-100 text-purple-600",
    indigo: "bg-indigo-50 border-indigo-100 text-indigo-600",
    emerald: "bg-emerald-50 border-emerald-100 text-emerald-600",
    amber: "bg-amber-50 border-amber-100 text-amber-600",
  };

  if (loading) {
    return (
      <div className="flex h-[75vh] flex-col items-center justify-center bg-dark-50">
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-primary-500/20 border-t-primary-500" />
        <p className="mt-4 text-xs font-bold uppercase tracking-widest text-primary-600">
          Loading XP Store & Rewards...
        </p>
      </div>
    );
  }

  const cap = summary?.championCap;
  const capBadge = capStatusLabels[cap?.status || "not_submitted"] || capStatusLabels.not_submitted;
  const policy = summary?.policy;

  return (
    <div className="bg-dark-50 w-full font-sans text-dark-800 pb-12">
      <div className="max-w-[1440px] mx-auto p-4 lg:p-6 space-y-6">
        {/* Top Hero: Wallet & Merit Progress */}
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] gap-5">
          {/* Spendable Wallet Card */}
          <div className="bg-gradient-to-br from-primary-600 via-primary-700 to-primary-900 rounded-[24px] p-4 sm:p-6 lg:p-7 text-white shadow-sm relative overflow-hidden">
            <div className="absolute -right-20 -top-20 w-64 h-64 bg-white/10 rounded-full blur-3xl pointer-events-none" />
            <div className="relative z-10 flex flex-col h-full justify-between">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest bg-white/15 border border-white/20 px-3 py-1 rounded-full text-primary-100 mb-3">
                    <Coins className="w-3.5 h-3.5 text-amber-300" />
                    Available XP Wallet
                  </span>
                  <div className="flex items-baseline gap-2.5">
                    <span className="break-all text-3xl sm:text-5xl font-display font-black tracking-tight tabular-nums">
                      {availableXp.toLocaleString("en-IN")}
                    </span>
                    <span className="text-lg font-bold text-amber-300">✦ XP</span>
                  </div>
                  <p className="text-xs text-primary-100 mt-1.5">
                    Redeem earned XP for notes, full subjects, and mock tests.
                  </p>
                </div>
                <Link
                  href="/xp/history"
                  className="shrink-0 bg-white/15 hover:bg-white/25 border border-white/20 text-white text-xs font-bold px-3.5 py-2 rounded-xl transition-colors"
                >
                  XP History →
                </Link>
              </div>

              <div className="grid grid-cols-3 gap-2 sm:gap-3 mt-6 pt-5 border-t border-white/20">
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-primary-100 font-bold">Total Earned</p>
                  <p className="break-all text-base sm:text-xl font-black mt-0.5 tabular-nums">
                    {totalEarned.toLocaleString("en-IN")}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-primary-100 font-bold">Total Spent</p>
                  <p className="break-all text-base sm:text-xl font-black mt-0.5 tabular-nums">
                    {totalSpent.toLocaleString("en-IN")}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-primary-100 font-bold">Assessed Penalties</p>
                  <p className="break-all text-base sm:text-xl font-black mt-0.5 tabular-nums">
                    {totalAssessedPenalties.toLocaleString("en-IN")}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Champion Rank & Merit Card */}
          <div className="bg-white border border-dark-100 rounded-[24px] p-4 sm:p-6 lg:p-7 shadow-sm flex flex-col justify-between">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700 shrink-0">
                    <XpRankIcon rank={rankName} className="size-5" />
                  </div>
                  <div>
                    <h2 className="font-display font-bold text-dark-900 text-lg leading-tight">
                      Champion Progress
                    </h2>
                    <p className="text-xs font-semibold text-primary-600 mt-0.5">
                      {rankName} Rank · Net XP Merit
                    </p>
                  </div>
                </div>
                <span className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full border ${capBadge.cls}`}>
                  {capBadge.label}
                </span>
              </div>

              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 mt-5">
                <div className="min-w-0 break-words text-2xl font-display font-black text-dark-900 tabular-nums">
                  {netXp.toLocaleString("en-IN")}{" "}
                  <span className="text-sm font-semibold text-dark-400">
                    / {(policy?.champion_cap?.min_net_xp ?? 10000).toLocaleString("en-IN")} Net XP
                  </span>
                </div>
                <span className="text-sm font-black text-primary-600">{championPct}%</span>
              </div>

              <div className="w-full h-2.5 bg-dark-100 rounded-full overflow-hidden mt-2.5">
                <div
                  className="h-full bg-gradient-to-r from-amber-400 to-amber-500 rounded-full transition-all duration-700"
                  style={{ width: `${championPct}%` }}
                />
              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-dark-100 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-dark-500">
                Store redemptions never reduce Net XP or Champion Cap progress.
              </p>
              <button
                type="button"
                onClick={() => setActiveTab("champion")}
                className="shrink-0 text-xs font-bold text-primary-600 hover:text-primary-700"
              >
                {cap?.metCount ?? 0}/6 Conditions →
              </button>
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="grid w-full grid-cols-2 sm:flex sm:w-auto sm:flex-wrap bg-dark-200/50 p-1.5 rounded-2xl border border-dark-100 backdrop-blur-md gap-1">
            {(
              [
                ["store", "XP Store", Gift],
                ["library", `My Library (${library.length})`, BookOpen],
                ["champion", "Champion Cap", Trophy],
                ["rules", "XP Rules", HelpCircle],
              ] as const
            ).map(([tabId, label, Icon]) => (
              <button
                key={tabId}
                type="button"
                onClick={() => setActiveTab(tabId)}
                aria-pressed={activeTab === tabId}
                className={`inline-flex min-h-11 items-center gap-1.5 px-2 py-2 text-left text-xs font-bold rounded-xl transition-all sm:gap-2 sm:px-4 ${
                  activeTab === tabId
                    ? "bg-white shadow-sm text-primary-700"
                    : "text-dark-600 hover:text-dark-900"
                }`}
              >
                <Icon aria-hidden="true" className="size-4 shrink-0" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/streaks"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-orange-50 hover:bg-orange-100 border border-orange-200 text-orange-700 text-xs font-bold transition-colors"
            >
              <Flame aria-hidden="true" className="size-4 shrink-0" />
              Streaks ({summary?.streaks?.currentStreak ?? 0}d)
            </Link>
            <Link
              href="/xp"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-dark-50 border border-dark-200 text-dark-700 text-xs font-bold transition-colors"
            >
              Points & XP
            </Link>
          </div>
        </div>

        {/* TAB 1: XP STORE */}
        {activeTab === "store" && (
          <section className="space-y-5">
            <div className="bg-white border border-dark-100 rounded-[24px] p-5 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-xl font-bold text-dark-900">Explore Rewards</h2>
                  <p className="text-xs text-dark-500 mt-0.5">
                    Unlock study notes, full subjects, and mock tests using your available XP.
                  </p>
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-bold text-dark-700 cursor-pointer select-none bg-dark-50 border border-dark-100 px-3 py-2 rounded-xl">
                  <input
                    type="checkbox"
                    checked={affordableOnly}
                    onChange={(e) => setAffordableOnly(e.target.checked)}
                    className="w-4 h-4 accent-primary-600 rounded"
                  />
                  Affordable only
                </label>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative min-w-0 flex-1">
                  <Search className="w-4 h-4 text-dark-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    aria-label="Search rewards"
                    placeholder="Search notes, mock tests, topics…"
                    className="w-full pl-10 pr-4 py-2.5 bg-dark-50 border border-dark-200 rounded-xl text-sm text-dark-900 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                  />
                </div>
                <select
                  aria-label="Sort rewards"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as "default" | "low" | "high" | "name")}
                  className="bg-dark-50 border border-dark-200 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-dark-700 focus:outline-none focus:border-primary-500"
                >
                  <option value="default">Recommended</option>
                  <option value="low">XP: low to high</option>
                  <option value="high">XP: high to low</option>
                  <option value="name">Name: A–Z</option>
                </select>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-2">
                  {categories.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setCategory(c.id)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all ${
                        category === c.id
                          ? "bg-primary-600 text-white border-primary-600 shadow-sm"
                          : "bg-white text-dark-600 border-dark-200 hover:border-primary-300"
                      }`}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-3 text-xs text-dark-500">
                  <span>
                    {filteredProducts.length} reward{filteredProducts.length === 1 ? "" : "s"}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setCategory("all");
                      setSearchTerm("");
                      setSortBy("default");
                      setAffordableOnly(false);
                    }}
                    className="font-bold text-primary-600 hover:text-primary-700"
                  >
                    Reset filters
                  </button>
                </div>
              </div>
            </div>

            {products.length === 0 ? (
              <p className="rounded-[24px] border border-dashed border-dark-200 bg-white p-6 text-center text-sm text-dark-600">
                There are no notes available for XP redemption yet.
              </p>
            ) : filteredProducts.length === 0 ? (
              <div className="bg-white border border-dashed border-dark-200 rounded-[24px] p-6 sm:p-12 text-center">
                <p className="font-display font-bold text-lg text-dark-900">No matching rewards</p>
                <p className="text-sm text-dark-500 mt-1">
                  Try clearing your search or disabling the Affordable only filter.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setCategory("all");
                    setSearchTerm("");
                    setSortBy("default");
                    setAffordableOnly(false);
                  }}
                  className="mt-4 px-5 py-2.5 bg-primary-600 text-white rounded-xl text-xs font-bold hover:bg-primary-700"
                >
                  Clear filters
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
                {filteredProducts.map((p) => {
                  const shortfall = Math.max(0, p.costXp - availableXp);
                  const ProductIcon = productIcons[p.slug] ?? categoryIcons[p.category] ?? Gift;
                  const iconBox = themeIconStyles[p.theme] || themeIconStyles.blue;
                  return (
                    <article
                      key={p.id}
                      className="bg-white border border-dark-100 rounded-[24px] p-5 sm:p-6 shadow-sm hover:shadow-md hover:border-primary-200 transition-all flex flex-col"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className={`w-12 h-12 shrink-0 rounded-2xl border flex items-center justify-center ${iconBox}`}>
                          <ProductIcon aria-hidden="true" className="size-6" />
                        </span>
                        <span
                          className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-lg border ${
                            p.owned
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : "bg-dark-50 text-dark-500 border-dark-100"
                          }`}
                        >
                          {p.owned ? "UNLOCKED" : p.tag}
                        </span>
                      </div>

                      <p className="text-[11px] font-bold uppercase tracking-wider text-primary-600 mt-4">
                        {p.categoryLabel}
                      </p>
                      <h3 className="font-display font-bold text-lg text-dark-900 mt-1 leading-snug">
                        {p.title}
                      </h3>
                      <p className="text-xs text-dark-400 font-medium mt-0.5">{p.subtitle}</p>
                      <p className="text-sm text-dark-600 mt-3 leading-relaxed flex-1">
                        {p.description}
                      </p>
                      <p className="text-xs text-dark-400 font-semibold mt-3">{p.metadata}</p>

                      <div className="border-t border-dark-100 mt-4 pt-4">
                        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 mb-3">
                          <span className="text-xl font-display font-black text-dark-900">
                            {p.costXp.toLocaleString("en-IN")}{" "}
                            <span className="text-xs font-bold text-amber-600">XP</span>
                          </span>
                          <span
                            className={`text-xs font-bold ${
                              p.owned
                                ? "text-emerald-600"
                                : shortfall > 0
                                ? "text-dark-400"
                                : "text-emerald-600"
                            }`}
                          >
                            {p.owned
                              ? "✓ In library"
                              : shortfall > 0
                              ? `${shortfall.toLocaleString("en-IN")} XP to go`
                              : "Ready to redeem"}
                          </span>
                        </div>

                        {p.owned ? (
                          <button
                            type="button"
                            onClick={() => setActiveTab("library")}
                            className="w-full py-2.5 rounded-xl bg-dark-50 hover:bg-dark-100 border border-dark-200 text-dark-800 text-xs font-bold transition-colors"
                          >
                            Open My Library
                          </button>
                        ) : shortfall > 0 ? (
                          <button
                            type="button"
                            onClick={() => setShortfallProduct(p)}
                            className="w-full py-2.5 rounded-xl bg-white hover:bg-dark-50 border border-dark-200 text-dark-700 text-xs font-bold transition-colors"
                          >
                            How to earn XP
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmProduct(p)}
                            className="w-full py-2.5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white text-xs font-bold shadow-sm transition-colors"
                          >
                            Redeem reward
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* TAB 2: MY LIBRARY */}
        {activeTab === "library" && (
          <section className="space-y-4">
            <div className="bg-white border border-dark-100 rounded-[24px] p-5 sm:p-6 shadow-sm flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-bold text-dark-900">Your Unlocked Resources</h2>
                <p className="text-xs text-dark-500 mt-0.5">
                  All redeemed XP Store resources and bundle entitlements appear here.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab("store")}
                className="px-4 py-2 rounded-xl bg-primary-50 text-primary-700 border border-primary-100 text-xs font-bold hover:bg-primary-100"
              >
                Browse XP Store →
              </button>
            </div>

            {library.length === 0 ? (
              <div className="bg-white border border-dashed border-dark-200 rounded-[24px] p-6 sm:p-12 text-center">
                <BookOpen className="w-10 h-10 text-dark-300 mx-auto mb-3" />
                <p className="font-display font-bold text-lg text-dark-900">Your library is empty</p>
                <p className="text-sm text-dark-500 mt-1">
                  Redeem your first reward in the XP Store to unlock study resources here.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab("store")}
                  className="mt-4 px-5 py-2.5 bg-primary-600 text-white rounded-xl text-xs font-bold hover:bg-primary-700"
                >
                  Explore rewards
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
                {library.map((item) => {
                  const p = item.product;
                  const ProductIcon = productIcons[p.slug] ?? categoryIcons[p.category] ?? Gift;
                  const iconBox = themeIconStyles[p.theme] || themeIconStyles.blue;
                  return (
                    <article
                      key={item.entitlementId}
                      className="bg-white border border-dark-100 rounded-[24px] p-5 sm:p-6 shadow-sm flex flex-col"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className={`w-12 h-12 shrink-0 rounded-2xl border flex items-center justify-center ${iconBox}`}>
                          <ProductIcon aria-hidden="true" className="size-6" />
                        </span>
                        <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200">
                          {item.source === "bundle" ? "VIA BUNDLE" : "UNLOCKED"}
                        </span>
                      </div>

                      <p className="text-[11px] font-bold uppercase tracking-wider text-primary-600 mt-4">
                        {p.categoryLabel}
                      </p>
                      <h3 className="font-display font-bold text-lg text-dark-900 mt-1">{p.title}</h3>
                      <p className="text-xs text-dark-400 font-medium mt-0.5">{p.subtitle}</p>
                      <p className="text-sm text-dark-600 mt-3 flex-1">{p.description}</p>
                      <p className="text-xs text-dark-400 font-semibold mt-3">
                        {p.metadata} · Unlocked{" "}
                        {new Date(item.unlockedAt).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </p>

                      <div className="border-t border-dark-100 mt-4 pt-4 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => setViewResource(p)}
                          className="flex-1 py-2.5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white text-xs font-bold transition-colors"
                        >
                          View resource
                        </button>
                        {p.targetUrl && (
                          <Link
                            href={p.targetUrl}
                            className="px-4 py-2.5 rounded-xl bg-dark-50 hover:bg-dark-100 border border-dark-200 text-dark-700 text-xs font-bold"
                          >
                            Open ↗
                          </Link>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* TAB 3: CHAMPION CAP */}
        {activeTab === "champion" && (
          <section className="space-y-5">
            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] gap-5">
              {/* Checklist */}
              <div className="bg-white border border-dark-100 rounded-[24px] p-4 sm:p-6 lg:p-7 shadow-sm">
                <div className="flex items-center justify-between gap-3 pb-4 border-b border-dark-100">
                  <div>
                    <h2 className="font-display text-xl font-bold text-dark-900">
                      Champion Cap Eligibility Checklist
                    </h2>
                    <p className="text-xs text-dark-500 mt-0.5">
                      All six conditions are mandatory. Eligibility is rechecked on submission, approval, and distribution.
                    </p>
                  </div>
                  <span className="text-sm font-black text-primary-600 bg-primary-50 border border-primary-100 px-3 py-1 rounded-xl shrink-0">
                    {cap?.metCount ?? 0} / 6 Met
                  </span>
                </div>

                <div className="divide-y divide-dark-100 mt-2">
                  {(cap?.checks || []).map((item: any) => {
                    const pct = Math.min(100, Math.max(0, (item.current / item.target) * 100));
                    return (
                      <div key={item.key} className="py-4">
                        <div className="flex items-start justify-between gap-2 sm:gap-3">
                          <div className="flex items-center gap-2.5">
                            {item.met ? (
                              <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
                            ) : (
                              <div className="w-5 h-5 rounded-full border-2 border-dark-300 shrink-0" />
                            )}
                            <span className="font-bold text-sm text-dark-900">{item.label}</span>
                          </div>
                          <span
                            className={`shrink-0 text-xs font-black ${
                              item.met ? "text-emerald-600" : "text-dark-500"
                            }`}
                          >
                            {item.isBoolean
                              ? item.met
                                ? "Clear"
                                : "Pending review"
                              : `${Number(item.current).toLocaleString("en-IN")} / ${Number(
                                  item.target
                                ).toLocaleString("en-IN")}`}
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-dark-100 mt-2.5 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-700 ${
                              item.met ? "bg-emerald-500" : "bg-primary-500"
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                <button
                  type="button"
                  disabled={!cap?.canSubmit}
                  onClick={() => setShowCapModal(true)}
                  className="w-full mt-4 py-3 rounded-xl bg-primary-600 hover:bg-primary-700 disabled:bg-dark-200 disabled:text-dark-500 text-white text-sm font-bold transition-colors"
                >
                  {cap?.canSubmit
                    ? cap?.status === "rejected"
                      ? "Resubmit Champion Cap Claim"
                      : "Submit Champion Cap Claim"
                    : cap?.eligible
                    ? `Claim ${capBadge.label}`
                    : "Complete all 6 conditions to unlock claim"}
                </button>
              </div>

              {/* Claim Status & Ranks */}
              <div className="space-y-5">
                <div className="bg-white border border-dark-100 rounded-[24px] p-6 shadow-sm">
                  <h3 className="font-display font-bold text-lg text-dark-900">Claim Status</h3>
                  <div className="mt-3 flex items-center gap-3">
                    <span className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${capBadge.cls}`}>
                      {capBadge.label}
                    </span>
                  </div>
                  {cap?.rejectionReason && (
                    <div className="mt-3 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
                      <b>Rejection reason:</b> {cap.rejectionReason}
                    </div>
                  )}
                  <p className="text-xs text-dark-500 mt-3 leading-relaxed">
                    One Champion Cap per student. Reaching Champion rank alone does not grant the cap until all six academic criteria and admin verification pass.
                  </p>

                  {cap?.logs?.length > 0 && (
                    <div className="mt-4 pt-4 border-t border-dark-100 space-y-2">
                      <p className="text-[10px] font-bold uppercase tracking-widest text-dark-400">
                        Claim Audit History
                      </p>
                      {cap.logs.slice(0, 5).map((l: any) => (
                        <div key={l.id} className="text-xs text-dark-600 flex justify-between gap-2">
                          <span>
                            {l.fromStatus} → <b>{l.toStatus}</b>
                            {l.reason ? ` · ${l.reason}` : ""}
                          </span>
                          <span className="text-dark-400 shrink-0">
                            {new Date(l.createdAt).toLocaleDateString("en-IN")}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="bg-white border border-dark-100 rounded-[24px] p-6 shadow-sm">
                  <h3 className="font-display font-bold text-lg text-dark-900 mb-3">Student Ranks (Net XP)</h3>
                  <div className="space-y-2">
                    {(policy?.ranks || []).map((r: any) => {
                      const active = r.name === rankName;
                      return (
                        <div
                          key={r.name}
                          className={`flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-3.5 py-2.5 rounded-xl text-xs font-bold border ${
                            active
                              ? "bg-primary-50 border-primary-200 text-primary-700"
                              : "bg-dark-50/50 border-dark-100 text-dark-600"
                          }`}
                        >
                          <span className="flex items-center gap-2">
                            <XpRankIcon rank={r.name} className="size-4 shrink-0" />
                            <span>{r.name}</span>
                          </span>
                          <span>
                            {r.min.toLocaleString("en-IN")}
                            {r.max === null ? "+" : `–${r.max.toLocaleString("en-IN")}`} Net XP
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* TAB 4: XP RULES */}
        {activeTab === "rules" && (
          <section className="space-y-5">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="bg-white border border-dark-100 rounded-[24px] p-6 shadow-sm">
                <h2 className="font-display font-bold text-lg text-dark-900 mb-4 flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-emerald-600" />
                  How You Earn XP
                </h2>
                <div className="divide-y divide-dark-100 text-sm">
                  {[
                    ["Complete Daily 20 MCQs (once per IST date)", "+10 XP"],
                    ["Daily accuracy 80% to <90% (exact fraction)", "+10 XP bonus"],
                    ["Daily accuracy 90% to <95% (exact fraction)", "+20 XP bonus"],
                    ["Daily accuracy 95% to 100% (exact fraction)", "+30 XP bonus"],
                    ["Complete designated Weekly Mock (1 per IST ISO week)", "+25 XP"],
                    ["Weekly Mock accuracy 90%+", "+30 XP bonus"],
                    ["Every 7-day streak milestone (claimable)", "+25 XP"],
                    ["Every 30-day streak milestone (claimable)", "+100 XP"],
                    ["Complete one subject (once per subject)", "+50 XP"],
                  ].map(([label, val]) => (
                    <div key={label} className="py-3 flex items-center justify-between gap-4">
                      <span className="text-dark-700">{label}</span>
                      <span className="font-black text-emerald-600 whitespace-nowrap">{val}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white border border-dark-100 rounded-[24px] p-6 shadow-sm">
                <h2 className="font-display font-bold text-lg text-dark-900 mb-4 flex items-center gap-2">
                  <ShieldAlert className="w-5 h-5 text-rose-600" />
                  XP Deductions & Penalties
                </h2>
                <div className="divide-y divide-dark-100 text-sm">
                  {[
                    ["Daily quiz accuracy below 40% (25% to <40%)", "−10 XP"],
                    ["Daily quiz accuracy below 25%", "−20 XP"],
                    ["Weekly mock accuracy below 40%", "−25 XP"],
                    ["Miss explicit committed daily challenge", "−5 XP"],
                    ["Inactive 7 consecutive completed IST days", "−25 XP"],
                    ["Confirmed cheating (after admin review)", "−100 XP + review"],
                  ].map(([label, val]) => (
                    <div key={label} className="py-3 flex items-center justify-between gap-4">
                      <span className="text-dark-700">{label}</span>
                      <span className="font-black text-rose-600 whitespace-nowrap">{val}</span>
                    </div>
                  ))}
                </div>
                <p className="text-xs text-dark-500 mt-4 leading-relaxed">
                  Accuracy penalties are exclusive (only the highest tier applies per attempt) and base completion XP still applies to valid attempts. No deductions are charged for individual wrong answers. Approved leave and technical failures are exempt.
                </p>
              </div>
            </div>

            <div className="bg-white border border-dark-100 rounded-[24px] p-6 shadow-sm space-y-2 text-sm text-dark-600 leading-relaxed">
              <h3 className="font-display font-bold text-base text-dark-900">
                Wallet XP vs. Net XP & Anti-Cheat Protection
              </h3>
              <p>
                <b>Net XP</b> = Total Earned − Total Assessed Penalties. Your rank and Champion Cap progress use Net XP, and store redemptions never reduce it.
              </p>
              <p>
                <b>Available XP</b> follows your chronological ledger with a floor of 0 XP. If a penalty exceeds your current wallet balance, you never go into wallet debt, though the full assessed penalty still reduces Net XP.
              </p>
              <p>
                Only first valid attempts count toward daily/weekly rewards, duplicate/translated questions are deduplicated, and all calculations are validated server-side.
              </p>
            </div>
          </section>
        )}
      </div>

      {/* Confirm Redemption Modal */}
      {confirmProduct && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-dark-900/60 backdrop-blur-sm">
          <div className={dialogPanelClass}>
            <div className="flex items-start justify-between gap-3">
              <h3 className="font-display text-xl font-bold text-dark-900">Confirm redemption</h3>
              <button
                type="button"
                onClick={() => setConfirmProduct(null)}
                aria-label="Close dialog"
                className="size-10 shrink-0 rounded-full bg-dark-50 hover:bg-dark-100 flex items-center justify-center text-dark-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="font-bold text-dark-900 mt-3">{confirmProduct.title}</p>
            <p className="text-xs text-dark-500 mt-0.5">{confirmProduct.metadata}</p>

            <div className="bg-dark-50 border border-dark-100 rounded-2xl p-4 mt-4 space-y-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-dark-600">Available XP</span>
                <b className="text-dark-900">{availableXp.toLocaleString("en-IN")} XP</b>
              </div>
              <div className="flex justify-between">
                <span className="text-dark-600">Reward cost</span>
                <b className="text-rose-600">−{confirmProduct.costXp.toLocaleString("en-IN")} XP</b>
              </div>
              <div className="flex justify-between border-t border-dark-200 pt-2.5">
                <span className="font-bold text-dark-800">Remaining balance</span>
                <b className="text-primary-700">
                  {(availableXp - confirmProduct.costXp).toLocaleString("en-IN")} XP
                </b>
              </div>
            </div>
            <p className="text-xs text-dark-500 mt-3">
              Redemption is final. This resource will be added to My Library and your Champion Cap Net XP remains unchanged.
            </p>
            <div className="flex flex-wrap gap-3 mt-5">
              <button
                type="button"
                onClick={() => setConfirmProduct(null)}
                className="flex-1 py-2.5 rounded-xl border border-dark-200 text-dark-700 text-sm font-bold hover:bg-dark-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleRedeemConfirm}
                className="flex-1 py-2.5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white text-sm font-bold"
              >
                {busy ? "Redeeming..." : "Confirm"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Shortfall Modal */}
      {shortfallProduct && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-dark-900/60 backdrop-blur-sm">
          <div className={dialogPanelClass}>
            <div className="flex items-start justify-between gap-3">
              <h3 className="font-display text-xl font-bold text-dark-900">Earn more XP</h3>
              <button
                type="button"
                onClick={() => setShortfallProduct(null)}
                aria-label="Close dialog"
                className="size-10 shrink-0 rounded-full bg-dark-50 hover:bg-dark-100 flex items-center justify-center text-dark-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="font-bold text-dark-900 mt-3">{shortfallProduct.title}</p>
            <p className="text-sm text-dark-600 mt-2 leading-relaxed">
              You need{" "}
              <b className="text-primary-700">
                {Math.max(0, shortfallProduct.costXp - availableXp).toLocaleString("en-IN")} more XP
              </b>{" "}
              to redeem this reward. Complete your Daily 20 MCQs, Weekly Mock, Subject Completions, or claim streak milestones.
            </p>
            <div className="flex flex-wrap gap-3 mt-5">
              <button
                type="button"
                onClick={() => setShortfallProduct(null)}
                className="flex-1 py-2.5 rounded-xl border border-dark-200 text-dark-700 text-sm font-bold hover:bg-dark-50"
              >
                Close
              </button>
              <Link
                href="/daily-practice"
                className="flex-1 text-center py-2.5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white text-sm font-bold"
              >
                Daily 20 MCQs →
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Unlocked Resource Modal */}
      {viewResource && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-dark-900/60 backdrop-blur-sm">
          <div className={dialogPanelClass}>
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 shrink-0 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <Check className="w-5 h-5" />
                </span>
                <h3 className="font-display text-lg font-bold text-dark-900">{viewResource.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setViewResource(null)}
                aria-label="Close dialog"
                className="size-10 shrink-0 rounded-full bg-dark-50 hover:bg-dark-100 flex items-center justify-center text-dark-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-sm text-dark-600 mt-3">{viewResource.description}</p>
            <p className="text-xs font-bold text-dark-500 mt-2">{viewResource.metadata}</p>
            <div className="mt-4 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-2xl p-3.5 text-xs font-medium">
              Unlocked in your account library. Use the button below to access the corresponding study section on MCQ Prep Zone.
            </div>
            <div className="flex flex-wrap gap-3 mt-5">
              <button
                type="button"
                onClick={() => setViewResource(null)}
                className="flex-1 py-2.5 rounded-xl border border-dark-200 text-dark-700 text-sm font-bold hover:bg-dark-50"
              >
                Done
              </button>
              {viewResource.targetUrl && (
                <Link
                  href={viewResource.targetUrl}
                  onClick={() => setViewResource(null)}
                  className="flex-1 text-center py-2.5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white text-sm font-bold"
                >
                  Open Resource ↗
                </Link>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Submit Champion Cap Claim Modal */}
      {showCapModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-dark-900/60 backdrop-blur-sm">
          <div className={dialogPanelClass}>
            <h3 className="font-display text-xl font-bold text-dark-900">Submit Champion Cap claim?</h3>
            <p className="text-sm text-dark-600 mt-2 leading-relaxed">
              Your account meets all six Champion Cap requirements. Submitting sends your eligibility snapshot to the admin team for verification and distribution.
            </p>
            <div className="flex flex-wrap gap-3 mt-5">
              <button
                type="button"
                onClick={() => setShowCapModal(false)}
                className="flex-1 py-2.5 rounded-xl border border-dark-200 text-dark-700 text-sm font-bold hover:bg-dark-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleCapClaim}
                className="flex-1 py-2.5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white text-sm font-bold"
              >
                {busy ? "Submitting..." : "Submit claim"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-24 lg:bottom-6 right-4 sm:right-6 max-w-[calc(100%_-_2rem)] z-50">
          <div
            className={`px-4 py-3 rounded-2xl shadow-xl border text-xs font-bold text-white flex items-center gap-2 ${
              toast.type === "success"
                ? "bg-emerald-600 border-emerald-500"
                : toast.type === "error"
                ? "bg-rose-600 border-rose-500"
                : "bg-dark-900 border-dark-700"
            }`}
          >
            {toast.message}
          </div>
        </div>
      )}
    </div>
  );
}

export default function RewardsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-[75vh] items-center justify-center bg-dark-50 text-xs font-bold text-dark-500">
          Loading XP Store...
        </div>
      }
    >
      <RewardsContent />
    </Suspense>
  );
}
