"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Download,
  Search,
  FileText,
  Trash2,
  Settings,
  Wifi,
  WifiOff,
  BookOpen,
  Loader2,
  RefreshCw,
  ExternalLink,
  Layers,
} from "lucide-react";
import {
  McqpModal,
  McqpToast,
  mcqpLoad,
  mcqpSave,
} from "@/components/mobile-pages/MobilePageShell";

type DownloadItemType = "Notes" | "Books" | "PDFs" | "Papers" | "Lessons";

type ResourceItem = {
  id: string;
  title: string;
  type: DownloadItemType;
  subtitle: string;
  description: string;
  pdfUrl: string | null;
  answerKeyUrl?: string | null;
  previewText?: string | null;
  href?: string | null;
  createdAt: string;
};

type OfflineRecord = {
  id: string;
  title: string;
  type: DownloadItemType;
  mimeType: string;
  size: number;
  at: number;
  blob: Blob;
};

type OfflineMeta = Omit<OfflineRecord, "blob">;

const DB_NAME = "mcqp_offline_downloads";
const STORE_NAME = "files";
const DB_VERSION = 1;

function openOfflineDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGetAllMeta(): Promise<Record<string, OfflineMeta>> {
  const db = await openOfflineDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const store = tx.objectStore(STORE_NAME);
    const req = store.getAll();
    req.onsuccess = () => {
      const map: Record<string, OfflineMeta> = {};
      for (const rec of req.result as OfflineRecord[]) {
        map[rec.id] = {
          id: rec.id,
          title: rec.title,
          type: rec.type,
          mimeType: rec.mimeType,
          size: rec.size,
          at: rec.at,
        };
      }
      resolve(map);
    };
    req.onerror = () => reject(req.error);
  });
}

async function idbGetFile(id: string): Promise<OfflineRecord | undefined> {
  const db = await openOfflineDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const req = tx.objectStore(STORE_NAME).get(id);
    req.onsuccess = () => resolve(req.result as OfflineRecord | undefined);
    req.onerror = () => reject(req.error);
  });
}

async function idbPutFile(record: OfflineRecord): Promise<void> {
  const db = await openOfflineDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function idbDeleteFile(id: string): Promise<void> {
  const db = await openOfflineDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function idbClearAll(): Promise<void> {
  const db = await openOfflineDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function resolveFetchUrl(rawUrl: string): string {
  if (rawUrl.startsWith("/")) return rawUrl;
  return `/api/proxy-pdf?url=${encodeURIComponent(rawUrl)}`;
}

const FILTER_TYPES = ["All", "Papers", "Notes", "Books", "PDFs", "Lessons"] as const;

export default function DashboardDownloadsPage() {
  const [catalog, setCatalog] = useState<ResourceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saved, setSaved] = useState<Record<string, OfflineMeta>>({});
  const [limitMb, setLimitMb] = useState<number>(50);
  const [filter, setFilter] = useState<string>("All");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<"recent" | "name" | "size">("recent");
  const [offlineOnly, setOfflineOnly] = useState(false);
  const [activeIds, setActiveIds] = useState<Record<string, boolean>>({});
  const [isOnline, setIsOnline] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [tempLimitMb, setTempLimitMb] = useState(50);
  const [viewState, setViewState] = useState<{
    item: ResourceItem;
    mode: "open" | "preview";
    textContent?: string;
    pdfObjectUrl?: string;
  } | null>(null);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3400);
  };

  const fetchCatalog = async () => {
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      const cached = mcqpLoad<ResourceItem[]>("downloads-catalog-cache", []);
      setCatalog(cached);
      setErrorMsg(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/downloads");
      if (res.status === 401) {
        setErrorMsg("Please log in to view your downloadable resources.");
        setCatalog([]);
        return;
      }
      if (!res.ok) throw new Error("Failed to load downloads");
      const json = await res.json();
      const items: ResourceItem[] = Array.isArray(json.data) ? json.data : [];
      setCatalog(items);
      mcqpSave("downloads-catalog-cache", items);
    } catch (err) {
      console.error("Failed to fetch downloads:", err);
      const cached = mcqpLoad<ResourceItem[]>("downloads-catalog-cache", []);
      if (cached.length > 0) {
        setCatalog(cached);
        showToast("Showing cached catalog (offline)");
      } else {
        setErrorMsg("Could not load downloadable resources. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const storedLimit = mcqpLoad<number>("offline-limit-mb", 50);
    setLimitMb(storedLimit);
    setTempLimitMb(storedLimit);

    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch((err) => {
        console.warn("Service worker registration failed:", err);
      });
    }

    idbGetAllMeta()
      .then(setSaved)
      .catch((err) => console.error("IndexedDB load error:", err));

    if (typeof navigator !== "undefined") {
      setIsOnline(navigator.onLine);
    }
    const onOnline = () => {
      setIsOnline(true);
      void fetchCatalog();
    };
    const onOffline = () => setIsOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);

    void fetchCatalog();

    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (viewState?.pdfObjectUrl) {
        URL.revokeObjectURL(viewState.pdfObjectUrl);
      }
    };
  }, [viewState]);

  const savedIds = Object.keys(saved);
  const totalBytes = savedIds.reduce((sum, id) => sum + (saved[id]?.size || 0), 0);
  const limitBytes = limitMb * 1024 * 1024;
  const pct = Math.min(100, (totalBytes / limitBytes) * 100);

  const effectiveCatalog = useMemo(() => {
    const existingIds = new Set(catalog.map((x) => x.id));
    const offlineOnlyItems: ResourceItem[] = Object.values(saved)
      .filter((meta) => !existingIds.has(meta.id))
      .map((meta) => ({
        id: meta.id,
        title: meta.title,
        type: meta.type,
        subtitle: "Saved offline",
        description: "Downloaded to your browser for offline access.",
        pdfUrl: null,
        createdAt: new Date(meta.at).toISOString(),
      }));
    return [...catalog, ...offlineOnlyItems];
  }, [catalog, saved]);

  const filteredList = useMemo(() => {
    const qLower = query.toLowerCase().trim();
    return effectiveCatalog
      .filter(
        (x) =>
          (filter === "All" || x.type === filter) &&
          (!offlineOnly || !!saved[x.id]) &&
          (!qLower ||
            `${x.title} ${x.subtitle} ${x.description}`.toLowerCase().includes(qLower))
      )
      .sort((a, b) => {
        if (sort === "name") return a.title.localeCompare(b.title);
        if (sort === "size") return (saved[b.id]?.size || 0) - (saved[a.id]?.size || 0);
        return (saved[b.id]?.at || 0) - (saved[a.id]?.at || 0);
      });
  }, [effectiveCatalog, filter, offlineOnly, saved, query, sort]);

  const handleSaveOffline = async (item: ResourceItem) => {
    if (saved[item.id] || activeIds[item.id]) return;
    if (!isOnline) {
      showToast("Connect to the internet to download this resource");
      return;
    }

    setActiveIds((prev) => ({ ...prev, [item.id]: true }));
    try {
      let blob: Blob;
      let mimeType = "text/plain;charset=utf-8";

      if (item.pdfUrl) {
        const res = await fetch(resolveFetchUrl(item.pdfUrl));
        if (!res.ok) {
          throw new Error(`Download failed (${res.status})`);
        }
        blob = await res.blob();
        mimeType = blob.type || "application/pdf";
      } else {
        const text =
          item.previewText || `${item.title}\n${item.subtitle}\n\n${item.description}`;
        blob = new Blob([text], { type: mimeType });
      }

      if (totalBytes + blob.size > limitBytes) {
        showToast(`Storage limit (${limitMb} MB) reached. Increase limit in Settings.`);
        return;
      }

      const record: OfflineRecord = {
        id: item.id,
        title: item.title,
        type: item.type,
        mimeType,
        size: blob.size,
        at: Date.now(),
        blob,
      };
      await idbPutFile(record);
      setSaved((prev) => ({
        ...prev,
        [item.id]: {
          id: record.id,
          title: record.title,
          type: record.type,
          mimeType: record.mimeType,
          size: record.size,
          at: record.at,
        },
      }));
      showToast(`Saved offline (${formatBytes(blob.size)})`);
    } catch (err) {
      console.error("Offline save error:", err);
      showToast("Failed to download resource for offline use");
    } finally {
      setActiveIds((prev) => {
        const copy = { ...prev };
        delete copy[item.id];
        return copy;
      });
    }
  };

  const handleOpenOffline = async (item: ResourceItem) => {
    try {
      const record = await idbGetFile(item.id);
      if (!record) {
        showToast("Offline copy not found");
        return;
      }
      if (record.mimeType.includes("pdf")) {
        const pdfObjectUrl = URL.createObjectURL(record.blob);
        setViewState({ item, mode: "open", pdfObjectUrl });
      } else {
        const textContent = await record.blob.text();
        setViewState({ item, mode: "open", textContent });
      }
    } catch (err) {
      console.error("Failed to open offline file:", err);
      showToast("Could not open offline file");
    }
  };

  const handleExport = async (item: ResourceItem) => {
    try {
      const record = await idbGetFile(item.id);
      let blob: Blob;
      let ext = "txt";
      if (record) {
        blob = record.blob;
        ext = record.mimeType.includes("pdf") ? "pdf" : "txt";
      } else if (item.pdfUrl) {
        const res = await fetch(resolveFetchUrl(item.pdfUrl));
        if (!res.ok) throw new Error("Failed");
        blob = await res.blob();
        ext = "pdf";
      } else {
        const text =
          item.previewText || `${item.title}\n${item.subtitle}\n\n${item.description}`;
        blob = new Blob([text], { type: "text/plain;charset=utf-8" });
      }
      const safeName = item.title.replace(/[^a-z0-9-_]+/gi, "-").toLowerCase();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${safeName || item.id}.${ext}`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      showToast("Could not export file");
    }
  };

  const handleConfirmRemove = async () => {
    if (!confirmRemoveId) return;
    try {
      await idbDeleteFile(confirmRemoveId);
      setSaved((prev) => {
        const next = { ...prev };
        delete next[confirmRemoveId];
        return next;
      });
      showToast("Removed from offline storage");
    } catch {
      showToast("Failed to remove offline file");
    } finally {
      setConfirmRemoveId(null);
    }
  };

  const handleConfirmClearAll = async () => {
    try {
      await idbClearAll();
      setSaved({});
      showToast("Cleared all offline files");
    } catch {
      showToast("Failed to clear offline storage");
    } finally {
      setConfirmClearOpen(false);
      setSettingsOpen(false);
    }
  };

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    setLimitMb(tempLimitMb);
    mcqpSave("offline-limit-mb", tempLimitMb);
    setSettingsOpen(false);
    showToast(`Storage limit updated to ${tempLimitMb} MB`);
  };

  const removeTarget = effectiveCatalog.find((x) => x.id === confirmRemoveId) || null;

  return (
    <div className="p-4 sm:p-6 lg:p-10 max-w-6xl mx-auto w-full space-y-6">
      {/* Header + Hero */}
      <section className="bg-gradient-to-br from-primary-600 via-primary-700 to-primary-900 rounded-[28px] p-6 sm:p-8 text-white shadow-xl shadow-primary-900/15 relative overflow-hidden">
        <div className="absolute -right-16 -top-16 w-64 h-64 rounded-full bg-white/10 blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-xs font-bold uppercase tracking-widest text-primary-100">
              {isOnline ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
              {isOnline ? "Online · Sync ready" : "Offline Mode"}
            </div>
            <h1 className="text-2xl sm:text-3xl font-display font-extrabold">
              Downloads &amp; Offline Access
            </h1>
            <p className="text-primary-100 text-sm max-w-xl">
              Download PYQs, notes, books, and lessons to your browser for offline study and quick export.
            </p>
          </div>

          <div className="w-full lg:w-80 bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-primary-100">
                Offline Storage
              </span>
              <button
                type="button"
                onClick={() => {
                  setTempLimitMb(limitMb);
                  setSettingsOpen(true);
                }}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-white hover:text-primary-100 bg-white/15 px-2.5 py-1 rounded-lg transition-colors"
              >
                <Settings className="w-3.5 h-3.5" /> Settings
              </button>
            </div>
            <div className="h-2.5 rounded-full bg-white/15 overflow-hidden">
              <div
                className="h-full rounded-full bg-accent-400 transition-all duration-300"
                style={{ width: `${pct}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-xs text-primary-100 font-semibold">
              <span>{savedIds.length} saved offline</span>
              <span>
                {formatBytes(totalBytes)} / {limitMb} MB
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Search & Controls */}
      <div className="bg-white border border-dark-100 rounded-2xl p-4 sm:p-5 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row gap-3 md:items-center justify-between">
          <div className="flex-1 flex items-center gap-3 bg-dark-50 border border-dark-200 focus-within:border-primary-500 rounded-xl px-4 py-2">
            <Search className="w-4 h-4 text-dark-400 shrink-0" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search resources"
              placeholder="Search papers, notes, books, or lessons…"
              className="w-full bg-transparent text-sm outline-none text-dark-900 placeholder:text-dark-400"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setOfflineOnly(!offlineOnly)}
              aria-pressed={offlineOnly}
              className={`px-4 py-2 rounded-xl text-xs font-bold border transition-all ${
                offlineOnly
                  ? "bg-primary-600 border-primary-600 text-white shadow-sm"
                  : "bg-dark-50 border-dark-200 text-dark-700 hover:border-primary-300"
              }`}
            >
              Offline only ({savedIds.length})
            </button>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as "recent" | "name" | "size")}
              aria-label="Sort resources"
              className="bg-dark-50 border border-dark-200 rounded-xl px-3.5 py-2 text-xs font-bold text-dark-700 outline-none focus:border-primary-500"
            >
              <option value="recent">Sort: Recent</option>
              <option value="name">Sort: Name</option>
              <option value="size">Sort: Size</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {FILTER_TYPES.map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={filter === t}
              onClick={() => setFilter(t)}
              className={`whitespace-nowrap px-4 py-1.5 rounded-full text-xs font-bold border transition-all ${
                filter === t
                  ? "bg-primary-600 border-primary-600 text-white shadow-sm"
                  : "bg-dark-50 border-dark-200 text-dark-600 hover:border-primary-300"
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* Results Header */}
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-display font-bold text-dark-900">
          {filteredList.length} resource{filteredList.length === 1 ? "" : "s"}
        </h2>
        <span className="text-xs font-medium text-dark-500">
          Stored in browser IndexedDB
        </span>
      </div>

      {/* Resource Cards */}
      {loading ? (
        <div className="bg-white border border-dark-100 rounded-2xl p-12 text-center space-y-3">
          <Loader2 className="w-8 h-8 text-primary-600 mx-auto animate-spin" />
          <p className="text-sm font-semibold text-dark-600">Loading your study resources…</p>
        </div>
      ) : errorMsg ? (
        <div className="bg-white border border-dark-100 rounded-2xl p-12 text-center space-y-3">
          <BookOpen className="w-8 h-8 text-dark-300 mx-auto" />
          <p className="font-bold text-dark-900">{errorMsg}</p>
          <button
            type="button"
            onClick={fetchCatalog}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary-600 text-white text-xs font-bold hover:bg-primary-700"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Retry
          </button>
        </div>
      ) : filteredList.length ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredList.map((item) => {
            const offlineMeta = saved[item.id];
            const isSaved = !!offlineMeta;
            const busy = !!activeIds[item.id];
            return (
              <article
                key={item.id}
                className="bg-white border border-dark-100 rounded-2xl p-5 shadow-sm hover:border-primary-200 transition-all flex flex-col justify-between gap-4"
              >
                <div className="flex items-start gap-4">
                  <div className="w-11 h-11 rounded-xl bg-primary-50 text-primary-600 flex items-center justify-center shrink-0">
                    {item.type === "Lessons" ? (
                      <Layers className="w-5 h-5" />
                    ) : (
                      <FileText className="w-5 h-5" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-dark-100 text-dark-600">
                        {item.type}
                      </span>
                      {isSaved && (
                        <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                          Saved · {formatBytes(offlineMeta.size)}
                        </span>
                      )}
                    </div>
                    <h3 className="font-bold text-dark-900 text-base">{item.title}</h3>
                    <p className="text-xs font-semibold text-primary-600 mt-0.5">{item.subtitle}</p>
                    <p className="text-sm text-dark-500 mt-1 line-clamp-2">{item.description}</p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 pt-3 border-t border-dark-100">
                  {isSaved ? (
                    <>
                      <button
                        type="button"
                        onClick={() => handleOpenOffline(item)}
                        className="px-4 py-2 rounded-xl bg-primary-600 hover:bg-primary-700 text-white text-xs font-bold transition-colors"
                      >
                        Open offline
                      </button>
                      <button
                        type="button"
                        onClick={() => handleExport(item)}
                        className="px-4 py-2 rounded-xl bg-dark-50 hover:bg-dark-100 text-dark-700 text-xs font-bold border border-dark-200 transition-colors"
                      >
                        Export file
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmRemoveId(item.id)}
                        className="ml-auto inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-rose-600 hover:bg-rose-50 text-xs font-bold transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Remove
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={busy || !isOnline}
                        onClick={() => handleSaveOffline(item)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary-600 hover:bg-primary-700 disabled:opacity-50 text-white text-xs font-bold transition-colors"
                      >
                        <Download className="w-3.5 h-3.5" />
                        {busy ? "Downloading…" : "Save offline"}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setViewState({
                            item,
                            mode: "preview",
                            textContent: item.previewText || item.description,
                          })
                        }
                        className="px-4 py-2 rounded-xl bg-dark-50 hover:bg-dark-100 text-dark-700 text-xs font-bold border border-dark-200 transition-colors"
                      >
                        Preview
                      </button>
                      {item.href && (
                        <Link
                          href={item.href}
                          className="ml-auto inline-flex items-center gap-1 px-3 py-2 rounded-xl text-primary-600 hover:bg-primary-50 text-xs font-bold transition-colors"
                        >
                          Open page <ExternalLink className="w-3.5 h-3.5" />
                        </Link>
                      )}
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="bg-white border border-dark-100 rounded-2xl p-12 text-center space-y-2">
          <BookOpen className="w-8 h-8 text-dark-300 mx-auto" />
          <p className="font-bold text-dark-900">No resources found</p>
          <p className="text-sm text-dark-500">
            {offlineOnly
              ? "You have not saved any resources offline yet."
              : "Try another category or clear your search query."}
          </p>
        </div>
      )}

      {/* Preview / Open Offline Modal */}
      <McqpModal
        open={!!viewState}
        title={viewState?.item.title || ""}
        onClose={() => {
          if (viewState?.pdfObjectUrl) {
            URL.revokeObjectURL(viewState.pdfObjectUrl);
          }
          setViewState(null);
        }}
      >
        {viewState && (
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <span className="inline-block text-xs font-bold px-2.5 py-1 rounded-lg bg-primary-50 text-primary-700">
                {viewState.item.type} · {viewState.mode === "open" ? "Offline copy" : "Preview"}
              </span>
              <span className="text-xs text-dark-500 font-medium">{viewState.item.subtitle}</span>
            </div>

            {viewState.pdfObjectUrl ? (
              <div className="space-y-3">
                <iframe
                  src={viewState.pdfObjectUrl}
                  title={viewState.item.title}
                  className="w-full h-[60vh] rounded-xl border border-dark-200 bg-dark-50"
                />
                <div className="flex gap-2">
                  <a
                    href={viewState.pdfObjectUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 py-2.5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white font-bold text-sm text-center"
                  >
                    Open in new tab
                  </a>
                  <button
                    type="button"
                    onClick={() => handleExport(viewState.item)}
                    className="px-4 py-2.5 rounded-xl border border-dark-200 hover:bg-dark-50 font-bold text-sm text-dark-700"
                  >
                    Download PDF
                  </button>
                </div>
              </div>
            ) : (
              <p className="text-sm text-dark-700 leading-relaxed whitespace-pre-line">
                {viewState.textContent}
              </p>
            )}

            {viewState.mode === "preview" && viewState.item.pdfUrl && isOnline && (
              <a
                href={resolveFetchUrl(viewState.item.pdfUrl)}
                target="_blank"
                rel="noopener noreferrer"
                className="block w-full py-2.5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white font-bold text-sm text-center"
              >
                Open PDF online
              </a>
            )}
          </div>
        )}
      </McqpModal>

      {/* Settings Modal */}
      <McqpModal
        open={settingsOpen}
        title="Offline storage settings"
        onClose={() => setSettingsOpen(false)}
      >
        <form onSubmit={handleSaveSettings} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-bold uppercase tracking-wider text-dark-500">
              Storage limit
            </label>
            <select
              value={tempLimitMb}
              onChange={(e) => setTempLimitMb(Number(e.target.value))}
              className="w-full bg-dark-50 border border-dark-200 rounded-xl px-4 py-2.5 text-sm font-semibold text-dark-800 outline-none focus:border-primary-500"
            >
              <option value={25}>25 MB</option>
              <option value={50}>50 MB</option>
              <option value={100}>100 MB</option>
              <option value={250}>250 MB</option>
            </select>
          </div>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <button
              type="submit"
              className="flex-1 py-2.5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white font-bold text-sm"
            >
              Save settings
            </button>
            <button
              type="button"
              onClick={() => setConfirmClearOpen(true)}
              className="flex-1 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-sm border border-rose-200"
            >
              Clear all offline data
            </button>
          </div>
        </form>
      </McqpModal>

      {/* Confirm Remove */}
      <McqpModal
        open={!!removeTarget}
        title="Remove offline copy?"
        onClose={() => setConfirmRemoveId(null)}
      >
        <p className="text-sm text-dark-600">
          Remove <strong>{removeTarget?.title}</strong> from offline storage? You can download it again anytime while online.
        </p>
        <div className="flex gap-3 pt-2">
          <button
            type="button"
            onClick={() => setConfirmRemoveId(null)}
            className="flex-1 py-2.5 rounded-xl border border-dark-200 hover:bg-dark-50 font-bold text-sm text-dark-700"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirmRemove}
            className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-sm"
          >
            Remove
          </button>
        </div>
      </McqpModal>

      {/* Confirm Clear All */}
      <McqpModal
        open={confirmClearOpen}
        title="Clear all offline data?"
        onClose={() => setConfirmClearOpen(false)}
      >
        <p className="text-sm text-dark-600">
          This removes all saved offline resources from this browser.
        </p>
        <div className="flex gap-3 pt-2">
          <button
            type="button"
            onClick={() => setConfirmClearOpen(false)}
            className="flex-1 py-2.5 rounded-xl border border-dark-200 hover:bg-dark-50 font-bold text-sm text-dark-700"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirmClearAll}
            className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-sm"
          >
            Clear all
          </button>
        </div>
      </McqpModal>

      <McqpToast message={toastMsg} />
    </div>
  );
}
