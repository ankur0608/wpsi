"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Search,
  Clock,
  ChevronRight,
  GraduationCap,
  Target,
  Shield,
  BookOpen,
  FileText,
  Calendar,
  Loader2,
  RefreshCw,
  ExternalLink,
} from "lucide-react";
import {
  McqpModal,
  mcqpLoad,
  mcqpSave,
} from "@/components/mobile-pages/MobilePageShell";

type SearchCatalogItem = {
  id: string;
  category:
    | "Exams"
    | "Subjects"
    | "Topics"
    | "Notes"
    | "Books"
    | "PYQs"
    | "Mock Tests"
    | "Lessons";
  title: string;
  description: string;
  tier: "Free" | "Premium";
  icon: "graduation-cap" | "target" | "shield" | "book" | "file" | "calendar";
  href: string;
};

const ALL_CATEGORIES = [
  "All",
  "Exams",
  "Subjects",
  "Topics",
  "Notes",
  "Books",
  "PYQs",
  "Mock Tests",
  "Lessons",
] as const;

const DEFAULT_POPULAR = ["GPSC", "WPSI", "Polity", "Reasoning"];
const normalize = (s: string) => s.normalize("NFKC").toLowerCase().trim();

function CategoryIcon({ name }: { name: string }) {
  switch (name) {
    case "graduation-cap":
      return <GraduationCap className="w-5 h-5" />;
    case "target":
      return <Target className="w-5 h-5" />;
    case "shield":
      return <Shield className="w-5 h-5" />;
    case "book":
      return <BookOpen className="w-5 h-5" />;
    case "calendar":
      return <Calendar className="w-5 h-5" />;
    default:
      return <FileText className="w-5 h-5" />;
  }
}

export default function DashboardSearchPage() {
  const [catalog, setCatalog] = useState<SearchCatalogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [cat, setCat] = useState("All");
  const [freeOnly, setFreeOnly] = useState(false);
  const [sort, setSort] = useState<"relevance" | "name">("relevance");
  const [recent, setRecent] = useState<string[]>([]);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [selectedItem, setSelectedItem] = useState<SearchCatalogItem | null>(null);

  const fetchCatalog = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/search");
      if (res.status === 401) {
        setErrorMsg("Please log in to search the catalog.");
        setCatalog([]);
        return;
      }
      if (!res.ok) throw new Error("Failed to load catalog");
      const json = await res.json();
      setCatalog(Array.isArray(json.data) ? json.data : []);
    } catch (err) {
      console.error("Failed to fetch search catalog:", err);
      setErrorMsg("Could not load search catalog. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setRecent(mcqpLoad<string[]>("recent-searches", []));
    fetchCatalog();
  }, []);

  const commitSearch = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;
    const next = [trimmed, ...recent.filter((x) => normalize(x) !== normalize(trimmed))].slice(0, 8);
    setRecent(next);
    mcqpSave("recent-searches", next);
  };

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { All: catalog.length };
    for (const item of catalog) {
      counts[item.category] = (counts[item.category] || 0) + 1;
    }
    return counts;
  }, [catalog]);

  const popularTerms = useMemo(() => {
    const examNames = catalog
      .filter((x) => x.category === "Exams")
      .slice(0, 2)
      .map((x) => x.title);
    const subjectNames = catalog
      .filter((x) => x.category === "Subjects")
      .slice(0, 2)
      .map((x) => x.title);
    const combined = Array.from(new Set([...examNames, ...subjectNames]));
    return combined.length >= 2 ? combined.slice(0, 4) : DEFAULT_POPULAR;
  }, [catalog]);

  const qNorm = normalize(query);
  const tokens = qNorm.split(/\s+/).filter(Boolean);

  const scored = useMemo(() => {
    return catalog
      .map((item) => {
        const hay = `${item.category} ${item.title} ${item.description}`;
        const score = tokens.reduce(
          (s, t) =>
            s + (normalize(item.title).includes(t) ? 3 : normalize(hay).includes(t) ? 1 : 0),
          0
        );
        return { item, score, hay };
      })
      .filter(
        ({ item, hay }) =>
          (cat === "All" || item.category === cat) &&
          (!freeOnly || item.tier === "Free") &&
          tokens.every((t) => normalize(hay).includes(t))
      )
      .sort((a, b) =>
        sort === "name" ? a.item.title.localeCompare(b.item.title) : b.score - a.score
      );
  }, [catalog, cat, freeOnly, sort, tokens]);

  const groups = useMemo(
    () => Array.from(new Set(scored.map((o) => o.item.category))),
    [scored]
  );

  return (
    <div className="p-4 sm:p-6 lg:p-10 max-w-6xl mx-auto w-full space-y-6">
      <div>
        <h1 className="text-2xl lg:text-3xl font-display font-bold text-dark-900">Global Search</h1>
        <p className="text-sm text-dark-500 mt-1">
          Find exams, subjects, topics, notes, books, PYQs, mock tests, and lessons in one place.
        </p>
      </div>

      <div className="bg-white border border-dark-100 rounded-2xl p-4 sm:p-5 shadow-sm space-y-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            commitSearch(query);
          }}
          className="flex items-center gap-3 bg-dark-50 border border-dark-200 focus-within:border-primary-500 rounded-2xl px-4 py-1.5 transition-colors"
        >
          <Search className="w-5 h-5 text-dark-400 shrink-0" />
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setExpanded({});
            }}
            aria-label="Search all content"
            placeholder="Search exams, topics, books, mock tests…"
            autoComplete="off"
            autoFocus
            className="w-full py-2 bg-transparent text-sm sm:text-base outline-none text-dark-900 placeholder:text-dark-400"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-primary-600 hover:bg-primary-700 text-white font-bold text-xs sm:text-sm transition-colors shrink-0"
          >
            Search
          </button>
        </form>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {ALL_CATEGORIES.map((c) => {
              const count = categoryCounts[c] ?? 0;
              return (
                <button
                  key={c}
                  type="button"
                  aria-pressed={cat === c}
                  onClick={() => setCat(c)}
                  className={`whitespace-nowrap px-3.5 py-1.5 rounded-full text-xs font-bold border transition-all ${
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
          <div className="flex items-center gap-4 shrink-0 self-end sm:self-center">
            <label className="inline-flex items-center gap-2 text-sm font-semibold text-dark-700 cursor-pointer">
              <input
                type="checkbox"
                checked={freeOnly}
                onChange={(e) => setFreeOnly(e.target.checked)}
                className="w-4 h-4 rounded accent-primary-600"
              />
              Free only
            </label>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as "relevance" | "name")}
              aria-label="Sort search results"
              className="px-3 py-1.5 rounded-xl border border-dark-200 bg-white text-sm font-semibold text-dark-700 outline-none"
            >
              <option value="relevance">Relevance</option>
              <option value="name">Name A–Z</option>
            </select>
          </div>
        </div>
      </div>

      {!qNorm && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="bg-white border border-dark-100 rounded-2xl p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-display font-bold text-dark-900">Recent searches</h2>
              <button
                type="button"
                onClick={() => {
                  setRecent([]);
                  mcqpSave("recent-searches", []);
                }}
                className="text-xs font-bold text-primary-600 hover:text-primary-700"
              >
                Clear all
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {recent.length ? (
                recent.map((x, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => {
                      setQuery(x);
                      setCat("All");
                      commitSearch(x);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-dark-50 hover:bg-primary-50 border border-dark-200 hover:border-primary-200 text-xs font-semibold text-dark-700 transition-colors"
                  >
                    <Clock className="w-3.5 h-3.5 text-dark-400" /> {x}
                  </button>
                ))
              ) : (
                <p className="text-xs text-dark-400">No recent searches yet.</p>
              )}
            </div>
          </section>

          <section className="bg-white border border-dark-100 rounded-2xl p-5 shadow-sm space-y-3">
            <h2 className="text-base font-display font-bold text-dark-900">Popular searches</h2>
            <div className="grid grid-cols-2 gap-2.5">
              {popularTerms.map((x) => (
                <button
                  key={x}
                  type="button"
                  onClick={() => {
                    setQuery(x);
                    setCat("All");
                    commitSearch(x);
                  }}
                  className="flex items-center gap-2.5 p-3 rounded-xl bg-dark-50 hover:bg-primary-50 border border-dark-100 hover:border-primary-200 text-xs sm:text-sm font-bold text-dark-800 transition-colors text-left"
                >
                  <Search className="w-4 h-4 text-primary-600 shrink-0" />
                  <span className="truncate">{x}</span>
                </button>
              ))}
            </div>
          </section>
        </div>
      )}

      <section className="space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-display font-bold text-dark-900">
            {loading
              ? "Loading catalog…"
              : qNorm
              ? `${scored.length} result${scored.length === 1 ? "" : "s"}`
              : "Explore content"}
          </h2>
          <span className="text-xs font-semibold text-dark-400">
            {catalog.length} items indexed
          </span>
        </div>

        {loading ? (
          <div className="bg-white border border-dark-100 rounded-2xl p-12 text-center space-y-3">
            <Loader2 className="w-8 h-8 text-primary-600 mx-auto animate-spin" />
            <p className="text-sm font-semibold text-dark-600">Searching live database…</p>
          </div>
        ) : errorMsg ? (
          <div className="bg-white border border-dark-100 rounded-2xl p-12 text-center space-y-3">
            <Search className="w-8 h-8 text-dark-300 mx-auto" />
            <p className="font-bold text-dark-900">{errorMsg}</p>
            <button
              type="button"
              onClick={fetchCatalog}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary-600 text-white text-xs font-bold hover:bg-primary-700"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Retry
            </button>
          </div>
        ) : scored.length ? (
          <div className="space-y-6">
            {groups.map((g) => {
              const items = scored.filter((o) => o.item.category === g);
              const isExp = !!expanded[g];
              const shown = isExp || cat !== "All" ? items : items.slice(0, 4);
              return (
                <div key={g} className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold uppercase tracking-wider text-dark-500">
                      {g} ({items.length})
                    </h3>
                    {items.length > 4 && cat === "All" && (
                      <button
                        type="button"
                        onClick={() => setExpanded((prev) => ({ ...prev, [g]: !prev[g] }))}
                        className="text-xs font-bold text-primary-600 hover:text-primary-700"
                      >
                        {isExp ? "Show less" : "View all"}
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {shown.map(({ item }) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          commitSearch(query);
                          setSelectedItem(item);
                        }}
                        className="w-full text-left bg-white hover:border-primary-300 border border-dark-100 rounded-2xl p-4 shadow-sm transition-all flex items-center gap-3.5 group"
                      >
                        <div className="w-11 h-11 rounded-xl bg-primary-50 text-primary-600 flex items-center justify-center shrink-0 group-hover:bg-primary-100 transition-colors">
                          <CategoryIcon name={item.icon} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-bold text-dark-900 text-sm sm:text-base truncate group-hover:text-primary-700">
                            {item.title}
                          </p>
                          <p className="text-xs text-dark-500 truncate mt-0.5">{item.description}</p>
                        </div>
                        <span
                          className={`text-[11px] font-bold px-2.5 py-1 rounded-lg shrink-0 ${
                            item.tier === "Free"
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-amber-50 text-amber-700"
                          }`}
                        >
                          {item.tier}
                        </span>
                        <ChevronRight className="w-4 h-4 text-dark-300 group-hover:text-primary-600 shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="bg-white border border-dark-100 rounded-2xl p-12 text-center space-y-3">
            <Search className="w-8 h-8 text-dark-300 mx-auto" />
            <p className="font-bold text-dark-900">No matching results</p>
            <p className="text-sm text-dark-500">Try a shorter keyword or clear your filters.</p>
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setFreeOnly(false);
                setCat("All");
              }}
              className="px-4 py-2 rounded-xl border border-dark-200 hover:bg-dark-50 text-sm font-bold text-dark-700"
            >
              Reset filters
            </button>
          </div>
        )}
      </section>

      <McqpModal
        open={!!selectedItem}
        title={selectedItem?.title || ""}
        onClose={() => setSelectedItem(null)}
      >
        {selectedItem && (
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-primary-50 text-primary-700">
                {selectedItem.category}
              </span>
              <span
                className={`text-xs font-bold px-2.5 py-1 rounded-lg ${
                  selectedItem.tier === "Free"
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-amber-50 text-amber-700"
                }`}
              >
                {selectedItem.tier}
              </span>
            </div>
            <p className="text-sm text-dark-700 leading-relaxed">{selectedItem.description}</p>
            <div className="flex gap-3">
              <Link
                href={selectedItem.href}
                className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white font-bold text-sm text-center"
              >
                Open {selectedItem.category.slice(0, -1) || "resource"}
                <ExternalLink className="w-4 h-4" />
              </Link>
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                className="px-5 py-2.5 rounded-xl border border-dark-200 hover:bg-dark-50 font-bold text-sm text-dark-700"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </McqpModal>
    </div>
  );
}
