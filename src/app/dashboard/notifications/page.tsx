"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Bell,
  Search,
  CheckCheck,
  SlidersHorizontal,
  Calendar,
  Target,
  BookOpen,
  RefreshCw,
  FileText,
  Clock,
  CheckCircle2,
  HelpCircle,
  Star,
  Gift,
  Wallet,
  Shield,
  Users,
  Download,
  Settings,
  Loader2,
  Layers,
} from "lucide-react";
import {
  McqpModal,
  McqpToast,
  mcqpLoad,
  mcqpSave,
  mcqpLocalDate,
  mcqpNiceDate,
  mcqpFmtTime,
} from "@/components/mobile-pages/MobilePageShell";

type ApiNotification = {
  id: string;
  title: string;
  message: string;
  type: string;
  isRead: boolean;
  createdAt: string;
};

type CategoryMeta = {
  icon: string;
  routeKey?: string;
};

const ROUTE_MAP: Record<string, { href: string; label: string }> = {
  "global-search": { href: "/dashboard/search", label: "Open Global Search" },
  "help-center": { href: "/help-center", label: "Open Help Center" },
  "downloads-offline": { href: "/dashboard/downloads", label: "Open Downloads & Offline" },
  "refer-invite": { href: "/dashboard/refer-invite", label: "Open Refer & Invite" },
  rewards: { href: "/xp/history", label: "View XP & Rewards" },
  payments: { href: "/dashboard/payments", label: "View Payment History" },
};

const CATEGORY_LIST = [
  "Rewards",
  "Study",
  "Exams",
  "Tests",
  "Current Affairs",
  "Payments",
  "Orders",
  "Referrals",
  "Downloads",
  "Support",
  "Account",
  "System",
  "Offers",
] as const;

type CategoryName = (typeof CATEGORY_LIST)[number];

const CATEGORIES = ["All", ...CATEGORY_LIST] as const;

const CATEGORY_META: Record<CategoryName, CategoryMeta> = {
  Rewards: { icon: "star", routeKey: "rewards" },
  Study: { icon: "book", routeKey: "global-search" },
  Exams: { icon: "target", routeKey: "global-search" },
  Tests: { icon: "check", routeKey: "global-search" },
  "Current Affairs": { icon: "file", routeKey: "global-search" },
  Payments: { icon: "wallet", routeKey: "payments" },
  Orders: { icon: "file", routeKey: "payments" },
  Referrals: { icon: "users", routeKey: "refer-invite" },
  Downloads: { icon: "download", routeKey: "downloads-offline" },
  Support: { icon: "help", routeKey: "help-center" },
  Account: { icon: "shield", routeKey: "help-center" },
  System: { icon: "settings" },
  Offers: { icon: "gift" },
};

const TYPE_CATALOG: { category: CategoryName; label: string }[] = [
  { category: "Rewards", label: "XP earned / penalty (XP_GAIN, XP_LOSS, XP)" },
  { category: "Rewards", label: "Rank / Level up (LEVEL_UP)" },
  { category: "Rewards", label: "Streak & milestone alerts (STREAK, MILESTONE)" },
  { category: "Study", label: "Learning, daily goal & revision reminders" },
  { category: "Exams", label: "Exam notifications, admit cards & results" },
  { category: "Tests", label: "Mock tests, daily challenges & live exams" },
  { category: "Current Affairs", label: "Daily & monthly current affairs" },
  { category: "Payments", label: "Payment & membership updates" },
  { category: "Orders", label: "Book order & refund updates" },
  { category: "Referrals", label: "Friend joined & referral rewards" },
  { category: "Downloads", label: "Offline resource download updates" },
  { category: "Support", label: "Support ticket & dispute updates" },
  { category: "Account", label: "Security, login & profile changes" },
  { category: "System", label: "Service & app updates" },
  { category: "Offers", label: "Offers & coupon notices" },
];

const DEFAULT_PREFS: Record<string, boolean> = Object.fromEntries(
  CATEGORY_LIST.map((c) => [c, c !== "Offers"])
);

function resolveNotificationCategory(notif: ApiNotification): {
  category: CategoryName;
  icon: string;
  routeKey?: string;
} {
  const rawType = (notif.type || "").toUpperCase().trim();
  const combined = `${rawType} ${notif.title} ${notif.message}`.toUpperCase();

  const directMatch = CATEGORY_LIST.find((c) => c.toUpperCase() === rawType);
  if (directMatch) {
    return { category: directMatch, ...CATEGORY_META[directMatch] };
  }

  let category: CategoryName = "System";
  let iconOverride: string | undefined;

  if (
    rawType.includes("XP") ||
    rawType.includes("LEVEL") ||
    rawType.includes("STREAK") ||
    rawType.includes("REWARD") ||
    rawType.includes("MILESTONE") ||
    rawType.includes("LEADERBOARD")
  ) {
    category = "Rewards";
    if (rawType.includes("STREAK")) iconOverride = "clock";
    else if (rawType.includes("REWARD") || rawType.includes("MILESTONE")) iconOverride = "gift";
    else iconOverride = "star";
  } else if (rawType.includes("TEST") || rawType.includes("MOCK") || rawType.includes("CHALLENGE") || rawType.includes("LIVE_EXAM")) {
    category = "Tests";
  } else if (rawType.includes("EXAM") || rawType.includes("ADMIT") || rawType.includes("OJAS")) {
    category = "Exams";
  } else if (rawType.includes("STUDY") || rawType.includes("LESSON") || rawType.includes("REVISION") || rawType.includes("GOAL")) {
    category = "Study";
  } else if (rawType.includes("CURRENT") || rawType.includes("AFFAIRS")) {
    category = "Current Affairs";
  } else if (rawType.includes("PAYMENT") || rawType.includes("MEMBERSHIP") || rawType.includes("SUBSCRIPTION")) {
    category = "Payments";
  } else if (rawType.includes("ORDER") || rawType.includes("REFUND") || rawType.includes("CANCEL")) {
    category = "Orders";
  } else if (rawType.includes("REFERRAL") || rawType.includes("INVITE")) {
    category = "Referrals";
  } else if (rawType.includes("DOWNLOAD")) {
    category = "Downloads";
  } else if (rawType.includes("SUPPORT") || rawType.includes("TICKET") || rawType.includes("DISPUTE")) {
    category = "Support";
  } else if (rawType.includes("ACCOUNT") || rawType.includes("SECURITY") || rawType.includes("LOGIN") || rawType.includes("PASSWORD") || rawType.includes("PROFILE")) {
    category = "Account";
  } else if (rawType.includes("OFFER") || rawType.includes("COUPON")) {
    category = "Offers";
  } else if (combined.includes("XP") || combined.includes("RANK") || combined.includes("STREAK")) {
    category = "Rewards";
  }

  const meta = CATEGORY_META[category];
  return {
    category,
    icon: iconOverride ?? meta.icon,
    routeKey: meta.routeKey,
  };
}

function NotifIcon({ name }: { name: string }) {
  switch (name) {
    case "calendar":
      return <Calendar className="w-5 h-5" />;
    case "target":
      return <Target className="w-5 h-5" />;
    case "book":
      return <BookOpen className="w-5 h-5" />;
    case "refresh":
      return <RefreshCw className="w-5 h-5" />;
    case "clock":
      return <Clock className="w-5 h-5" />;
    case "check":
      return <CheckCircle2 className="w-5 h-5" />;
    case "help":
      return <HelpCircle className="w-5 h-5" />;
    case "star":
      return <Star className="w-5 h-5" />;
    case "gift":
      return <Gift className="w-5 h-5" />;
    case "wallet":
      return <Wallet className="w-5 h-5" />;
    case "shield":
      return <Shield className="w-5 h-5" />;
    case "users":
      return <Users className="w-5 h-5" />;
    case "download":
      return <Download className="w-5 h-5" />;
    case "settings":
      return <Settings className="w-5 h-5" />;
    default:
      return <FileText className="w-5 h-5" />;
  }
}

export default function DashboardNotificationsPage() {
  const [items, setItems] = useState<ApiNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [status, setStatus] = useState<"All" | "Unread" | "Read">("All");
  const [cat, setCat] = useState<string>("All");
  const [groupBy, setGroupBy] = useState<"category" | "date">("category");
  const [query, setQuery] = useState("");
  const [prefs, setPrefs] = useState<Record<string, boolean>>(DEFAULT_PREFS);
  const [tempPrefs, setTempPrefs] = useState<Record<string, boolean>>(DEFAULT_PREFS);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [prefsOpen, setPrefsOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const fetchNotifications = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/notifications?all=true");
      if (res.status === 401) {
        setErrorMsg("Please log in to view your notifications.");
        setItems([]);
        return;
      }
      if (!res.ok) {
        throw new Error("Failed to load notifications");
      }
      const json = await res.json();
      setItems(Array.isArray(json.data) ? json.data : []);
    } catch (err) {
      console.error("Failed to fetch notifications:", err);
      setErrorMsg("Could not load notifications. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
    const loadedPrefs = mcqpLoad<Record<string, boolean>>("notification-prefs", DEFAULT_PREFS);
    setPrefs(loadedPrefs);
    setTempPrefs(loadedPrefs);
  }, []);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3400);
  };

  const markAllRead = async () => {
    const prev = items;
    setItems((curr) => curr.map((n) => ({ ...n, isRead: true })));
    try {
      const res = await fetch("/api/notifications", { method: "PUT" });
      if (!res.ok) throw new Error("Failed");
      showToast("All updates marked as read");
    } catch {
      setItems(prev);
      showToast("Could not mark all as read");
    }
  };

  const toggleRead = async (id: string, nextRead: boolean) => {
    const prev = items;
    setItems((curr) => curr.map((n) => (n.id === id ? { ...n, isRead: nextRead } : n)));
    try {
      const res = await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, isRead: nextRead }),
      });
      if (!res.ok) throw new Error("Failed");
    } catch {
      setItems(prev);
      showToast("Could not update notification status");
    }
  };

  const enrichedItems = useMemo(
    () =>
      items.map((n) => ({
        ...n,
        meta: resolveNotificationCategory(n),
      })),
    [items]
  );

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { All: enrichedItems.length };
    for (const c of CATEGORY_LIST) counts[c] = 0;
    for (const n of enrichedItems) {
      counts[n.meta.category] = (counts[n.meta.category] || 0) + 1;
    }
    return counts;
  }, [enrichedItems]);

  const unreadCount = enrichedItems.filter((n) => !n.isRead).length;
  const qLower = query.toLowerCase().trim();

  const filtered = useMemo(
    () =>
      enrichedItems
        .filter((n) => {
          const matchesStatus =
            status === "All" || (status === "Read" ? n.isRead : !n.isRead);
          const matchesCat = cat === "All" || n.meta.category === cat;
          const matchesQuery =
            !qLower ||
            `${n.title} ${n.message} ${n.meta.category} ${n.type}`
              .toLowerCase()
              .includes(qLower);
          return matchesStatus && matchesCat && matchesQuery;
        })
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [enrichedItems, status, cat, qLower]
  );

  const groups = useMemo(() => {
    const result: Record<string, typeof filtered> = {};
    if (groupBy === "category") {
      for (const c of CATEGORY_LIST) {
        const list = filtered.filter((n) => n.meta.category === c);
        if (list.length > 0) {
          result[c] = list;
        }
      }
    } else {
      const todayStr = mcqpLocalDate();
      filtered.forEach((n) => {
        const d = mcqpLocalDate(new Date(n.createdAt));
        const g = d === todayStr ? "Today" : mcqpNiceDate(d);
        (result[g] ??= []).push(n);
      });
    }
    return result;
  }, [filtered, groupBy]);

  const selectedItem = enrichedItems.find((n) => n.id === selectedId) || null;
  const selectedRoute = selectedItem?.meta.routeKey
    ? ROUTE_MAP[selectedItem.meta.routeKey]
    : null;

  return (
    <div className="p-4 sm:p-6 lg:p-10 max-w-6xl mx-auto w-full space-y-6">
      {/* Hero */}
      <section className="bg-gradient-to-br from-primary-600 via-primary-700 to-primary-900 rounded-[28px] p-6 sm:p-8 text-white shadow-xl shadow-primary-900/15 relative overflow-hidden">
        <div className="absolute -right-16 -top-16 w-64 h-64 rounded-full bg-white/10 blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-xs font-bold uppercase tracking-widest text-primary-100">
              <Bell className="w-3.5 h-3.5" /> Your Inbox
            </div>
            <h1 className="text-2xl sm:text-3xl font-display font-extrabold">
              {loading
                ? "Loading updates…"
                : unreadCount
                ? `${unreadCount} unread update${unreadCount === 1 ? "" : "s"}`
                : "You’re all caught up"}
            </h1>
            <p className="text-primary-100 text-sm">
              Stay informed on exams, mock tests, streaks, and account updates organized by category.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <button
              type="button"
              onClick={markAllRead}
              disabled={loading || unreadCount === 0}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-primary-700 font-bold text-xs sm:text-sm hover:bg-primary-50 transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <CheckCheck className="w-4 h-4" /> Mark all as read
            </button>
            <button
              type="button"
              onClick={() => {
                setTempPrefs(prefs);
                setPrefsOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-bold text-xs sm:text-sm transition-colors border border-white/20"
            >
              <SlidersHorizontal className="w-4 h-4" /> Preferences
            </button>
          </div>
        </div>
      </section>

      {/* Search & Filters */}
      <div className="bg-white border border-dark-100 rounded-2xl p-4 sm:p-5 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row gap-3 md:items-center justify-between">
          <div className="flex-1 flex items-center gap-3 bg-dark-50 border border-dark-200 focus-within:border-primary-500 rounded-xl px-4 py-2">
            <Search className="w-4 h-4 text-dark-400 shrink-0" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search notifications"
              placeholder="Search notifications…"
              className="w-full bg-transparent text-sm outline-none text-dark-900 placeholder:text-dark-400"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            {(["All", "Unread", "Read"] as const).map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={status === s}
                onClick={() => setStatus(s)}
                className={`px-4 py-2 rounded-xl text-xs font-bold border transition-all ${
                  status === s
                    ? "bg-primary-600 border-primary-600 text-white shadow-sm"
                    : "bg-dark-50 border-dark-200 text-dark-600 hover:border-primary-300"
                }`}
              >
                {s}
                {s === "Unread" ? ` (${unreadCount})` : ""}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setGroupBy(groupBy === "category" ? "date" : "category")}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border bg-dark-50 border-dark-200 text-dark-700 hover:border-primary-300 transition-all"
              title="Switch grouping mode"
            >
              <Layers className="w-3.5 h-3.5" />
              {groupBy === "category" ? "Category-wise" : "Date-wise"}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((c) => {
            const count = categoryCounts[c] ?? 0;
            return (
              <button
                key={c}
                type="button"
                aria-pressed={cat === c}
                onClick={() => setCat(c)}
                className={`whitespace-nowrap px-4 py-1.5 rounded-full text-xs font-bold border transition-all ${
                  cat === c
                    ? "bg-primary-600 border-primary-600 text-white shadow-sm"
                    : "bg-dark-50 border-dark-200 text-dark-600 hover:border-primary-300"
                }`}
              >
                {c}
                {count > 0 ? ` (${count})` : ""}
              </button>
            );
          })}
        </div>
      </div>

      {/* Count + Catalog link */}
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-display font-bold text-dark-900">
          {filtered.length} update{filtered.length === 1 ? "" : "s"}
        </h2>
        <button
          type="button"
          onClick={() => setCatalogOpen(true)}
          className="text-xs sm:text-sm font-bold text-primary-600 hover:text-primary-700"
        >
          All notification types
        </button>
      </div>

      {/* Content */}
      {loading ? (
        <div className="bg-white border border-dark-100 rounded-2xl p-12 text-center space-y-3">
          <Loader2 className="w-8 h-8 text-primary-600 mx-auto animate-spin" />
          <p className="text-sm font-semibold text-dark-600">Loading your notifications…</p>
        </div>
      ) : errorMsg ? (
        <div className="bg-white border border-dark-100 rounded-2xl p-12 text-center space-y-3">
          <Bell className="w-8 h-8 text-dark-300 mx-auto" />
          <p className="font-bold text-dark-900">{errorMsg}</p>
          <button
            type="button"
            onClick={fetchNotifications}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary-600 text-white text-xs font-bold hover:bg-primary-700"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Retry
          </button>
        </div>
      ) : filtered.length ? (
        <div className="space-y-6">
          {Object.entries(groups).map(([g, ns]) => (
            <section key={g} className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-widest text-dark-500 flex items-center gap-2">
                  <span>{g}</span>
                  <span className="px-2 py-0.5 rounded-full bg-dark-100 text-dark-600 text-[11px] font-bold">
                    {ns.length}
                  </span>
                </h3>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                {ns.map((n) => {
                  const category = n.meta.category;
                  return (
                    <article
                      key={n.id}
                      className={`rounded-2xl border p-4 shadow-sm transition-all flex flex-col justify-between gap-3 ${
                        n.isRead
                          ? "bg-white border-dark-100 hover:border-primary-200"
                          : "bg-primary-50/40 border-primary-200 hover:border-primary-300"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          if (!n.isRead) {
                            toggleRead(n.id, true);
                          }
                          setSelectedId(n.id);
                        }}
                        className="w-full text-left flex items-start gap-3.5 group"
                      >
                        <div
                          className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                            category === "Rewards"
                              ? "bg-amber-50 text-amber-600"
                              : category === "Account"
                              ? "bg-rose-50 text-rose-600"
                              : category === "Payments"
                              ? "bg-emerald-50 text-emerald-600"
                              : "bg-primary-50 text-primary-600"
                          }`}
                        >
                          <NotifIcon name={n.meta.icon} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <p className="font-bold text-dark-900 text-sm sm:text-base group-hover:text-primary-700 truncate">
                              {n.title}
                            </p>
                            {!n.isRead && (
                              <span
                                className="w-2.5 h-2.5 rounded-full bg-primary-600 shrink-0"
                                aria-label="Unread"
                              />
                            )}
                          </div>
                          <p className="text-xs sm:text-sm text-dark-600 mt-0.5 line-clamp-2">
                            {n.message}
                          </p>
                        </div>
                      </button>
                      <div className="flex items-center justify-between pt-2 border-t border-dark-100/70 text-xs">
                        <span className="text-dark-400 font-medium">
                          {category} · {mcqpFmtTime(n.createdAt)}
                        </span>
                        <button
                          type="button"
                          onClick={() => toggleRead(n.id, !n.isRead)}
                          className="font-bold text-primary-600 hover:text-primary-700"
                        >
                          {n.isRead ? "Mark unread" : "Mark read"}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="bg-white border border-dark-100 rounded-2xl p-12 text-center space-y-2">
          <Search className="w-8 h-8 text-dark-300 mx-auto" />
          <p className="font-bold text-dark-900">No notifications here</p>
          <p className="text-sm text-dark-500">
            {items.length === 0
              ? "Practice MCQs or complete challenges to earn XP and receive updates."
              : "Try another category or switch to All."}
          </p>
        </div>
      )}

      <McqpModal
        open={!!selectedItem}
        title={selectedItem?.title || ""}
        onClose={() => setSelectedId(null)}
      >
        {selectedItem && (
          <div className="space-y-4">
            <span className="inline-block text-xs font-bold px-2.5 py-1 rounded-lg bg-primary-50 text-primary-700">
              {selectedItem.meta.category}
            </span>
            <p className="text-sm text-dark-700 leading-relaxed">{selectedItem.message}</p>
            <p className="text-xs text-dark-400">{mcqpFmtTime(selectedItem.createdAt)}</p>
            <div className="flex gap-3">
              {selectedRoute && (
                <Link
                  href={selectedRoute.href}
                  className="flex-1 py-2.5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white font-bold text-sm text-center"
                >
                  {selectedRoute.label}
                </Link>
              )}
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="flex-1 py-2.5 rounded-xl border border-dark-200 hover:bg-dark-50 font-bold text-sm text-dark-700"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </McqpModal>

      <McqpModal
        open={catalogOpen}
        title="All notification types"
        onClose={() => setCatalogOpen(false)}
      >
        <p className="text-xs text-dark-500">
          {CATEGORY_LIST.length} notification categories supported.
        </p>
        <div className="space-y-3">
          {CATEGORY_LIST.map((c) => (
            <div key={c} className="bg-dark-50 border border-dark-100 rounded-xl p-3.5 space-y-1">
              <h3 className="text-sm font-bold text-dark-900">{c}</h3>
              <div className="flex flex-col gap-0.5">
                {TYPE_CATALOG.filter((t) => t.category === c).map((t, idx) => (
                  <span key={idx} className="text-xs text-dark-600">
                    • {t.label}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </McqpModal>

      <McqpModal
        open={prefsOpen}
        title="Notification preferences"
        onClose={() => setPrefsOpen(false)}
      >
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            setPrefs(tempPrefs);
            mcqpSave("notification-prefs", tempPrefs);
            setPrefsOpen(false);
            showToast("Preferences saved locally");
          }}
        >
          <p className="text-xs text-dark-500">
            Optional categories can be muted. Essential account, payment and service notices remain enabled.
          </p>
          <div className="divide-y divide-dark-100">
            {CATEGORY_LIST.map((c) => {
              const essential = ["Account", "Payments", "System"].includes(c);
              return (
                <label
                  key={c}
                  className="flex items-center justify-between py-2.5 text-sm font-semibold text-dark-800 cursor-pointer"
                >
                  <span>
                    {c}
                    {essential ? " (essential)" : ""}
                  </span>
                  <input
                    type="checkbox"
                    checked={essential || !!tempPrefs[c]}
                    disabled={essential}
                    onChange={(e) =>
                      setTempPrefs((prev) => ({ ...prev, [c]: e.target.checked }))
                    }
                    className="w-4 h-4 rounded accent-primary-600"
                  />
                </label>
              );
            })}
          </div>
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white font-bold text-sm"
          >
            Save preferences
          </button>
        </form>
      </McqpModal>

      <McqpToast message={toastMsg} />
    </div>
  );
}
