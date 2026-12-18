"use client";

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Bookmark,
  BookOpen,
  CheckSquare,
  ClipboardList,
  ExternalLink,
  FileText,
  Folder,
  FolderInput,
  FolderPlus,
  Home,
  Layers,
  LayoutGrid,
  LayoutList,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Zap,
} from 'lucide-react';
import {
  BookmarkCollection,
  BookmarkCounts,
  BookmarkItem,
  BookmarkItemType,
  COLLECTION_COLORS,
  ITEM_TYPE_META,
} from '@/components/bookmarks/types';
import {
  CollectionFormModal,
  McqReviseModal,
  MoveToCollectionModal,
  PracticeRunnerModal,
  SaveFromLibraryModal,
} from '@/components/bookmarks/BookmarkModals';

type CategoryFilter = 'ALL' | BookmarkItemType;
type CollectionFilter = 'ALL' | 'UNCATEGORIZED' | string;
type SortOption = 'recent' | 'title' | 'oldest';
type ViewMode = 'list' | 'grid';

const CATEGORY_TABS: { key: CategoryFilter; label: string }[] = [
  { key: 'ALL', label: 'All items' },
  { key: 'MCQ', label: 'MCQs' },
  { key: 'MOCK_TEST', label: 'Mock tests' },
  { key: 'BOOK', label: 'Books & PDFs' },
  { key: 'PYQ', label: 'PYQs' },
  { key: 'LESSON', label: 'Lessons' },
  { key: 'NOTE', label: 'Notes' },
];

function ItemTypeIcon({ type }: { type: BookmarkItemType }) {
  const meta = ITEM_TYPE_META[type];
  const Icon =
    type === 'MCQ'
      ? Zap
      : type === 'MOCK_TEST'
      ? ClipboardList
      : type === 'BOOK'
      ? BookOpen
      : type === 'PYQ'
      ? FileText
      : Layers;

  return (
    <span className={`grid size-11 shrink-0 place-items-center rounded-2xl ${meta.bg} ${meta.text}`}>
      <Icon className="size-5" aria-hidden="true" />
    </span>
  );
}

export default function BookmarksPage() {
  const [items, setItems] = useState<BookmarkItem[]>([]);
  const [collections, setCollections] = useState<BookmarkCollection[]>([]);
  const [counts, setCounts] = useState<BookmarkCounts>({
    ALL: 0,
    MCQ: 0,
    MOCK_TEST: 0,
    BOOK: 0,
    PYQ: 0,
    LESSON: 0,
    NOTE: 0,
    uncategorized: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters & view state
  const [activeCategory, setActiveCategory] = useState<CategoryFilter>('ALL');
  const [activeCollection, setActiveCollection] = useState<CollectionFilter>('ALL');
  const [subjectFilter, setSubjectFilter] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<SortOption>('recent');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<ViewMode>('list');

  // Selection state
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Modals state
  const [collectionModalOpen, setCollectionModalOpen] = useState(false);
  const [editingCollection, setEditingCollection] = useState<BookmarkCollection | null>(null);
  const [moveModalIds, setMoveModalIds] = useState<string[] | null>(null);
  const [moveModalCurrentColId, setMoveModalCurrentColId] = useState<string | null>(null);
  const [reviseItem, setReviseItem] = useState<BookmarkItem | null>(null);
  const [practiceOpen, setPracticeOpen] = useState(false);
  const [practiceItems, setPracticeItems] = useState<BookmarkItem[]>([]);
  const [libraryModalOpen, setLibraryModalOpen] = useState(false);

  useEffect(() => {
    try {
      const savedView = localStorage.getItem('mpz-bookmark-view');
      if (savedView === 'list' || savedView === 'grid') {
        setViewMode(savedView);
      }
    } catch {
      // ignore storage error
    }
  }, []);

  const changeViewMode = (mode: ViewMode) => {
    setViewMode(mode);
    try {
      localStorage.setItem('mpz-bookmark-view', mode);
    } catch {
      // ignore storage error
    }
  };

  const fetchBookmarks = useCallback(async () => {
    setError(null);
    try {
      const res = await fetch('/api/bookmarks?includeResources=true');
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Failed to load bookmarks');
      setItems(json.items || []);
      setCollections(json.collections || []);
      if (json.counts) setCounts(json.counts);
    } catch (err: any) {
      setError(err.message || 'Could not load your saved library');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBookmarks();
  }, [fetchBookmarks]);

  const subjectOptions = useMemo(() => {
    const unique = Array.from(
      new Set(items.map((i) => i.subject).filter((s) => s && s !== 'All subjects'))
    ).sort((a, b) => a.localeCompare(b));
    return ['ALL', ...unique];
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = items.filter((item) => {
      if (activeCategory !== 'ALL' && item.itemType !== activeCategory) return false;
      if (activeCollection === 'UNCATEGORIZED' && item.collectionId !== null) return false;
      if (
        activeCollection !== 'ALL' &&
        activeCollection !== 'UNCATEGORIZED' &&
        item.collectionId !== activeCollection
      ) {
        return false;
      }
      if (subjectFilter !== 'ALL' && item.subject !== subjectFilter) return false;
      if (q) {
        const haystack = [
          item.title,
          item.subject,
          item.topic,
          item.detail,
          item.provider,
          item.collection?.name || '',
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'title') {
      return [...list].sort((a, b) => a.title.localeCompare(b.title));
    }
    if (sortBy === 'oldest') {
      return [...list].sort(
        (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      );
    }
    return [...list].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }, [items, activeCategory, activeCollection, subjectFilter, searchQuery, sortBy]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const allFilteredSelected =
    filteredItems.length > 0 && filteredItems.every((i) => selectedIds.includes(i.id));

  const toggleSelectAll = () => {
    if (allFilteredSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredItems.map((i) => i.id));
    }
  };

  const handleRemoveSingle = async (item: BookmarkItem) => {
    setItems((prev) => prev.filter((i) => i.id !== item.id));
    setSelectedIds((prev) => prev.filter((id) => id !== item.id));
    try {
      const res = await fetch('/api/bookmarks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          item.itemType === 'MCQ'
            ? { mcqId: item.mcqId }
            : { itemType: item.itemType, itemId: item.itemId }
        ),
      });
      if (!res.ok) throw new Error('Failed');
      fetchBookmarks();
    } catch {
      fetchBookmarks();
    }
  };

  const handleBulkRemove = async () => {
    if (selectedIds.length === 0) return;
    const idsToRemove = [...selectedIds];
    setItems((prev) => prev.filter((i) => !idsToRemove.includes(i.id)));
    setSelectedIds([]);
    setSelectMode(false);
    try {
      await fetch('/api/bookmarks', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'remove', bookmarkIds: idsToRemove }),
      });
      fetchBookmarks();
    } catch {
      fetchBookmarks();
    }
  };

  const handleDeleteCollection = async (col: BookmarkCollection) => {
    try {
      const res = await fetch(`/api/bookmarks/collections/${col.id}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        if (activeCollection === col.id) setActiveCollection('ALL');
        fetchBookmarks();
      }
    } catch {
      // ignore
    }
  };

  const startPracticeMcqs = (subset: BookmarkItem[]) => {
    const mcqs = subset.filter((i) => i.itemType === 'MCQ' && i.mcq);
    if (mcqs.length === 0) return;
    setPracticeItems(mcqs);
    setPracticeOpen(true);
  };

  const resetFilters = () => {
    setActiveCategory('ALL');
    setActiveCollection('ALL');
    setSubjectFilter('ALL');
    setSearchQuery('');
    setSelectedIds([]);
  };

  const allMcqItems = useMemo(() => items.filter((i) => i.itemType === 'MCQ' && i.mcq), [items]);
  const filteredMcqItems = useMemo(
    () => filteredItems.filter((i) => i.itemType === 'MCQ' && i.mcq),
    [filteredItems]
  );

  if (loading) {
    return (
      <div className="mx-auto w-full max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8 font-sans animate-pulse">
        <div className="rounded-3xl border border-dark-100 bg-white p-6 sm:p-7 shadow-sm">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <div className="size-12 rounded-2xl bg-dark-100" />
              <div className="space-y-2">
                <div className="h-7 w-48 rounded-lg bg-dark-100" />
                <div className="h-4 w-72 max-w-full rounded-md bg-dark-100" />
              </div>
            </div>
            <div className="flex gap-2.5">
              <div className="h-10 w-32 rounded-xl bg-dark-100" />
              <div className="h-10 w-36 rounded-xl bg-dark-100" />
            </div>
          </div>
        </div>

        <div className="h-24 rounded-2xl bg-primary-100/60" />

        <div className="grid grid-cols-1 lg:grid-cols-[260px_minmax(0,1fr)] gap-6">
          <div className="hidden lg:block rounded-3xl border border-dark-100 bg-white p-4 space-y-3">
            <div className="h-5 w-28 rounded bg-dark-100" />
            <div className="h-10 rounded-xl bg-dark-100" />
            <div className="h-10 rounded-xl bg-dark-100" />
            <div className="h-10 rounded-xl bg-dark-100" />
          </div>
          <div className="rounded-3xl border border-dark-100 bg-white p-5 space-y-4">
            <div className="flex gap-2">
              <div className="h-9 w-24 rounded-xl bg-dark-100" />
              <div className="h-9 w-20 rounded-xl bg-dark-100" />
              <div className="h-9 w-24 rounded-xl bg-dark-100" />
            </div>
            <div className="space-y-3 pt-2">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="flex items-center gap-3.5 rounded-2xl border border-dark-100 p-4">
                  <div className="size-11 rounded-2xl bg-dark-100 shrink-0" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 w-3/4 rounded bg-dark-100" />
                    <div className="h-3 w-1/2 rounded bg-dark-100" />
                  </div>
                  <div className="h-9 w-20 rounded-xl bg-dark-100 shrink-0" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto flex min-h-[70vh] max-w-2xl items-center justify-center p-4 sm:p-8 font-sans">
        <div className="w-full overflow-hidden rounded-3xl border border-dark-100 bg-white shadow-sm">
          <div className="relative border-b border-dark-100 bg-gradient-to-br from-primary-50/70 via-white to-rose-50/60 px-6 py-8 text-center">
            <div className="mx-auto mb-4 grid size-16 place-items-center rounded-2xl border border-rose-100 bg-white text-rose-500 shadow-sm">
              <AlertTriangle className="size-8" aria-hidden="true" />
            </div>
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-dark-900">
              Unable to load your Saved Library
            </h1>
            <p className="mx-auto mt-2 max-w-md text-sm text-dark-500 leading-relaxed">
              We ran into a temporary issue while fetching your bookmarks and collections. Your saved items are safe—try refreshing below.
            </p>
            <div className="mt-4 inline-flex items-center gap-2 rounded-xl border border-rose-200/70 bg-rose-50/70 px-3.5 py-1.5 text-xs font-semibold text-rose-700">
              <span className="size-1.5 rounded-full bg-rose-500" />
              {error}
            </div>
          </div>

          <div className="p-6 sm:p-7 text-center space-y-6">
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setLoading(true);
                  fetchBookmarks();
                }}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-primary-600 px-6 py-3 text-sm font-bold text-white shadow-sm shadow-primary-500/20 hover:bg-primary-700 transition-colors"
              >
                <RefreshCw className="size-4" />
                Try again
              </button>
              <Link
                href="/dashboard"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border border-dark-200 bg-white px-6 py-3 text-sm font-bold text-dark-700 hover:bg-dark-50 transition-colors"
              >
                <Home className="size-4 text-dark-500" />
                Back to Dashboard
              </Link>
            </div>

            <div className="border-t border-dark-100 pt-5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-dark-400 mb-3">
                Or continue studying
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <Link
                  href="/practice"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-dark-100 bg-dark-50/80 px-3.5 py-2 text-xs font-bold text-dark-700 hover:border-primary-200 hover:bg-primary-50/60 hover:text-primary-700 transition-colors"
                >
                  <Zap className="size-3.5 text-primary-600" />
                  MCQ Practice
                </Link>
                <Link
                  href="/test"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-dark-100 bg-dark-50/80 px-3.5 py-2 text-xs font-bold text-dark-700 hover:border-primary-200 hover:bg-primary-50/60 hover:text-primary-700 transition-colors"
                >
                  <ClipboardList className="size-3.5 text-violet-600" />
                  Mock Tests
                </Link>
                <Link
                  href="/dashboard/books"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-dark-100 bg-dark-50/80 px-3.5 py-2 text-xs font-bold text-dark-700 hover:border-primary-200 hover:bg-primary-50/60 hover:text-primary-700 transition-colors"
                >
                  <BookOpen className="size-3.5 text-amber-600" />
                  Books &amp; PDFs
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8 font-sans">
      {/* ─── Header Card ───────────────────────────────────────────────────── */}
      <section className="rounded-3xl border border-dark-100 bg-white p-5 sm:p-7 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary-50 text-primary-600 border border-primary-100">
              <Bookmark className="size-6" />
            </span>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-dark-900">
                  Saved Library
                </h1>
                <span className="rounded-full bg-dark-100 px-3 py-0.5 text-xs font-bold text-dark-700">
                  {counts.ALL} {counts.ALL === 1 ? 'item' : 'items'}
                </span>
              </div>
              <p className="mt-1 text-sm text-dark-500">
                Organize your bookmarked MCQs, mock tests, books, PYQs, and lessons into custom collections.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              onClick={() => setLibraryModalOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-primary-50 border border-primary-200 px-4 py-2.5 text-xs sm:text-sm font-bold text-primary-700 hover:bg-primary-100 transition-colors"
            >
              <Plus className="size-4" />
              Save resource
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingCollection(null);
                setCollectionModalOpen(true);
              }}
              className="inline-flex items-center gap-2 rounded-xl border border-dark-200 bg-white px-4 py-2.5 text-xs sm:text-sm font-bold text-dark-700 hover:bg-dark-50 transition-colors"
            >
              <FolderPlus className="size-4 text-primary-600" />
              New collection
            </button>
          </div>
        </div>
      </section>

      {/* ─── Active Recall Banner ──────────────────────────────────────────── */}
      {allMcqItems.length > 0 && (
        <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-primary-600 via-primary-600 to-primary-700 p-5 sm:p-6 text-white shadow-md shadow-primary-500/15">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-white/15 backdrop-blur-xs">
                <Sparkles className="size-6 text-white" />
              </span>
              <div>
                <h2 className="font-display text-lg font-bold">
                  Turn saved questions into mastery
                </h2>
                <p className="mt-0.5 text-sm text-primary-100">
                  {allMcqItems.length} bookmarked {allMcqItems.length === 1 ? 'MCQ' : 'MCQs'} ready for active recall revision.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => startPracticeMcqs(allMcqItems)}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-bold text-primary-700 shadow-sm hover:bg-primary-50 transition-colors shrink-0"
            >
              <Play className="size-4 fill-current" />
              Practice all {allMcqItems.length} MCQs
            </button>
          </div>
        </section>
      )}

      {/* ─── Mobile Collections Strip ──────────────────────────────────────── */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 lg:hidden">
        <button
          type="button"
          onClick={() => setActiveCollection('ALL')}
          className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold border transition-colors ${
            activeCollection === 'ALL'
              ? 'bg-primary-600 text-white border-primary-600'
              : 'bg-white text-dark-600 border-dark-200'
          }`}
        >
          All ({counts.ALL})
        </button>
        {collections.map((col) => (
          <button
            key={col.id}
            type="button"
            onClick={() => setActiveCollection(col.id)}
            className={`inline-flex items-center gap-1.5 shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold border transition-colors ${
              activeCollection === col.id
                ? 'bg-primary-600 text-white border-primary-600'
                : 'bg-white text-dark-600 border-dark-200'
            }`}
          >
            <span
              className={`size-2 rounded-full ${
                activeCollection === col.id
                  ? 'bg-white'
                  : COLLECTION_COLORS[col.color]?.dot || 'bg-primary-500'
              }`}
            />
            {col.name} ({col.count})
          </button>
        ))}
        <button
          type="button"
          onClick={() => setActiveCollection('UNCATEGORIZED')}
          className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold border transition-colors ${
            activeCollection === 'UNCATEGORIZED'
              ? 'bg-primary-600 text-white border-primary-600'
              : 'bg-white text-dark-600 border-dark-200'
          }`}
        >
          Uncategorized ({counts.uncategorized})
        </button>
      </div>

      {/* ─── Main 2-Column Workspace ───────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-[260px_minmax(0,1fr)] gap-6 items-start">
        {/* Left Collections Rail (Desktop) */}
        <aside className="hidden lg:block rounded-3xl border border-dark-100 bg-white p-4 shadow-sm sticky top-24">
          <div className="flex items-center justify-between px-2 pb-3 border-b border-dark-100">
            <h2 className="font-display text-sm font-bold uppercase tracking-wider text-dark-500">
              Collections
            </h2>
            <button
              type="button"
              onClick={() => {
                setEditingCollection(null);
                setCollectionModalOpen(true);
              }}
              className="rounded-lg p-1.5 text-dark-500 hover:bg-primary-50 hover:text-primary-600 transition-colors"
              title="New collection"
              aria-label="New collection"
            >
              <Plus className="size-4" />
            </button>
          </div>

          <div className="mt-3 space-y-1">
            <button
              type="button"
              onClick={() => setActiveCollection('ALL')}
              className={`w-full flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors ${
                activeCollection === 'ALL'
                  ? 'bg-primary-50 text-primary-700'
                  : 'text-dark-600 hover:bg-dark-50'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Bookmark className="size-4" />
                All bookmarks
              </span>
              <span className="text-xs font-bold opacity-75">{counts.ALL}</span>
            </button>

            {collections.map((col) => {
              const dot = COLLECTION_COLORS[col.color]?.dot || COLLECTION_COLORS.blue.dot;
              const isActive = activeCollection === col.id;
              return (
                <div
                  key={col.id}
                  className={`group flex items-center gap-1 rounded-xl px-3 py-2 text-sm font-semibold transition-colors ${
                    isActive
                      ? 'bg-primary-50 text-primary-700'
                      : 'text-dark-600 hover:bg-dark-50'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setActiveCollection(col.id)}
                    className="flex flex-1 items-center gap-2.5 min-w-0 text-left"
                  >
                    <span className={`size-2.5 rounded-full shrink-0 ${dot}`} />
                    <span className="truncate">{col.name}</span>
                  </button>
                  <span className="text-xs font-bold opacity-75 mr-1">{col.count}</span>
                  <div className="hidden group-hover:flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCollection(col);
                        setCollectionModalOpen(true);
                      }}
                      className="rounded-md p-1 text-dark-400 hover:bg-white hover:text-primary-600"
                      title="Rename collection"
                      aria-label={`Rename ${col.name}`}
                    >
                      <Pencil className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteCollection(col)}
                      className="rounded-md p-1 text-dark-400 hover:bg-white hover:text-rose-600"
                      title="Delete collection"
                      aria-label={`Delete ${col.name}`}
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}

            <button
              type="button"
              onClick={() => setActiveCollection('UNCATEGORIZED')}
              className={`w-full flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors ${
                activeCollection === 'UNCATEGORIZED'
                  ? 'bg-primary-50 text-primary-700'
                  : 'text-dark-600 hover:bg-dark-50'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Folder className="size-4" />
                Uncategorized
              </span>
              <span className="text-xs font-bold opacity-75">{counts.uncategorized}</span>
            </button>
          </div>

          <div className="mt-4 rounded-2xl bg-dark-50 p-3.5 text-xs text-dark-500 leading-relaxed">
            Group bookmarks by exam, weak subject, or last-minute revision priority.
          </div>
        </aside>

        {/* Main Panel */}
        <section className="rounded-3xl border border-dark-100 bg-white shadow-sm overflow-hidden min-w-0">
          {/* Category Pills */}
          <div className="flex items-center gap-2 overflow-x-auto border-b border-dark-100 px-4 py-3.5">
            {CATEGORY_TABS.map((tab) => {
              const count = counts[tab.key];
              const active = activeCategory === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => {
                    setActiveCategory(tab.key);
                    setSelectedIds([]);
                  }}
                  className={`inline-flex items-center gap-1.5 shrink-0 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
                    active
                      ? 'bg-primary-600 text-white shadow-xs'
                      : 'bg-dark-50 text-dark-600 hover:bg-dark-100'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-[10px] ${
                      active ? 'bg-white/20 text-white' : 'bg-white text-dark-500'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Search, Subject, Sort & View Controls */}
          <div className="flex flex-wrap items-center gap-2.5 border-b border-dark-100 px-4 py-3">
            <div className="flex flex-1 min-w-[200px] items-center gap-2 rounded-xl border border-dark-200 bg-dark-50/50 px-3 py-2 focus-within:border-primary-500 focus-within:bg-white">
              <Search className="size-4 text-dark-400 shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSelectedIds([]);
                }}
                placeholder="Search saved questions, topics, resources..."
                className="w-full bg-transparent text-xs sm:text-sm text-dark-800 focus:outline-none"
              />
            </div>

            <select
              value={subjectFilter}
              onChange={(e) => {
                setSubjectFilter(e.target.value);
                setSelectedIds([]);
              }}
              aria-label="Filter by subject"
              className="rounded-xl border border-dark-200 bg-white px-3 py-2 text-xs font-semibold text-dark-700 focus:border-primary-500 focus:outline-none"
            >
              {subjectOptions.map((s) => (
                <option key={s} value={s}>
                  {s === 'ALL' ? 'All subjects' : s}
                </option>
              ))}
            </select>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              aria-label="Sort bookmarks"
              className="rounded-xl border border-dark-200 bg-white px-3 py-2 text-xs font-semibold text-dark-700 focus:border-primary-500 focus:outline-none"
            >
              <option value="recent">Recently saved</option>
              <option value="title">Title A–Z</option>
              <option value="oldest">Oldest first</option>
            </select>
          </div>

          {/* Bulk & View Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-dark-100 bg-dark-50/50 px-4 py-2.5">
            <div className="flex items-center gap-3 flex-wrap">
              <span className="text-xs font-semibold text-dark-500">
                <strong className="text-dark-900">{filteredItems.length}</strong>{' '}
                {filteredItems.length === 1 ? 'item' : 'items'}
              </span>

              {filteredMcqItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => startPracticeMcqs(filteredMcqItems)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-primary-50 border border-primary-200 px-2.5 py-1 text-xs font-bold text-primary-700 hover:bg-primary-100"
                >
                  <Zap className="size-3.5" />
                  Practice {filteredMcqItems.length}
                </button>
              )}

              {selectMode && (
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-dark-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allFilteredSelected}
                    onChange={toggleSelectAll}
                    className="size-4 rounded border-dark-300 text-primary-600 focus:ring-primary-500"
                  />
                  Select all
                </label>
              )}
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {selectMode && selectedIds.length > 0 && (
                <>
                  <span className="text-xs font-bold text-primary-700">
                    {selectedIds.length} selected
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setMoveModalCurrentColId(null);
                      setMoveModalIds(selectedIds);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-dark-200 bg-white px-3 py-1.5 text-xs font-bold text-dark-700 hover:bg-dark-50"
                  >
                    <FolderInput className="size-3.5" />
                    Move
                  </button>
                  <button
                    type="button"
                    onClick={handleBulkRemove}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-600 hover:bg-rose-100"
                  >
                    <Trash2 className="size-3.5" />
                    Remove
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => {
                  setSelectMode((v) => !v);
                  setSelectedIds([]);
                }}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors ${
                  selectMode
                    ? 'border-primary-500 bg-primary-50 text-primary-700'
                    : 'border-dark-200 bg-white text-dark-700 hover:bg-dark-50'
                }`}
              >
                <CheckSquare className="size-3.5" />
                {selectMode ? 'Done' : 'Select'}
              </button>

              <div className="inline-flex rounded-xl border border-dark-200 bg-white p-0.5">
                <button
                  type="button"
                  onClick={() => changeViewMode('list')}
                  aria-label="List view"
                  className={`rounded-lg p-1.5 transition-colors ${
                    viewMode === 'list'
                      ? 'bg-primary-50 text-primary-600'
                      : 'text-dark-400 hover:text-dark-700'
                  }`}
                >
                  <LayoutList className="size-4" />
                </button>
                <button
                  type="button"
                  onClick={() => changeViewMode('grid')}
                  aria-label="Grid view"
                  className={`rounded-lg p-1.5 transition-colors ${
                    viewMode === 'grid'
                      ? 'bg-primary-50 text-primary-600'
                      : 'text-dark-400 hover:text-dark-700'
                  }`}
                >
                  <LayoutGrid className="size-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Items List or Grid */}
          {filteredItems.length === 0 ? (
            <div className="p-12 text-center">
              <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-primary-50 text-primary-600">
                <Bookmark className="size-7" />
              </div>
              <h3 className="mt-4 font-display text-lg font-bold text-dark-900">
                {items.length === 0 ? 'Your saved library is empty' : 'No matching bookmarks'}
              </h3>
              <p className="mt-1 text-sm text-dark-500 max-w-md mx-auto">
                {items.length === 0
                  ? 'Bookmark MCQs during practice or save mock tests, books, PYQs, and lessons to revise them here.'
                  : 'Try switching categories, clearing your search, or selecting a different collection.'}
              </p>
              <div className="mt-5 flex items-center justify-center gap-3 flex-wrap">
                {items.length > 0 ? (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="rounded-xl bg-primary-50 border border-primary-200 px-4 py-2 text-xs font-bold text-primary-700 hover:bg-primary-100"
                  >
                    Clear filters
                  </button>
                ) : (
                  <>
                    <Link
                      href="/practice"
                      className="rounded-xl bg-primary-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-primary-700"
                    >
                      Practice MCQs
                    </Link>
                    <button
                      type="button"
                      onClick={() => setLibraryModalOpen(true)}
                      className="rounded-xl border border-dark-200 bg-white px-4 py-2.5 text-xs font-bold text-dark-700 hover:bg-dark-50"
                    >
                      Browse study materials
                    </button>
                  </>
                )}
              </div>
            </div>
          ) : (
            <div
              className={
                viewMode === 'grid'
                  ? 'grid grid-cols-1 md:grid-cols-2 gap-3.5 p-4'
                  : 'divide-y divide-dark-100'
              }
            >
              {filteredItems.map((item) => {
                const meta = ITEM_TYPE_META[item.itemType];
                const isSelected = selectedIds.includes(item.id);
                const colBadge = item.collection
                  ? COLLECTION_COLORS[item.collection.color]?.badge || COLLECTION_COLORS.blue.badge
                  : null;

                return (
                  <article
                    key={item.id}
                    className={
                      viewMode === 'grid'
                        ? `flex flex-col justify-between gap-4 rounded-2xl border p-4 transition-colors ${
                            isSelected
                              ? 'border-primary-500 bg-primary-50/30'
                              : 'border-dark-100 bg-white hover:border-primary-200'
                          }`
                        : `flex flex-col sm:flex-row sm:items-center gap-3.5 p-4 sm:px-5 transition-colors ${
                            isSelected ? 'bg-primary-50/30' : 'hover:bg-dark-50/50'
                          }`
                    }
                  >
                    <div className="flex items-start gap-3.5 min-w-0 flex-1">
                      {selectMode && (
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelect(item.id)}
                          aria-label={`Select ${item.title}`}
                          className="mt-1 size-4 shrink-0 rounded border-dark-300 text-primary-600 focus:ring-primary-500"
                        />
                      )}

                      <ItemTypeIcon type={item.itemType} />

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={`rounded-md border px-2 py-0.5 text-[11px] font-bold ${meta.pill}`}>
                            {meta.label}
                          </span>
                          <span className="text-xs font-semibold text-dark-500">
                            {item.subject}
                          </span>
                          {item.collection && colBadge && (
                            <span className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold ${colBadge}`}>
                              <Folder className="size-3" />
                              {item.collection.name}
                            </span>
                          )}
                        </div>

                        <h3 className="mt-1.5 font-display text-sm sm:text-[15px] font-bold text-dark-900 leading-snug line-clamp-2">
                          {item.title}
                        </h3>

                        <p className="mt-1 text-xs text-dark-500 truncate">
                          {item.detail}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-1.5 shrink-0">
                      {item.itemType === 'MCQ' ? (
                        <button
                          type="button"
                          onClick={() => setReviseItem(item)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-primary-50 border border-primary-200 px-3.5 py-2 text-xs font-bold text-primary-700 hover:bg-primary-100 transition-colors"
                        >
                          <Play className="size-3.5" />
                          Revise
                        </button>
                      ) : item.externalUrl ? (
                        <a
                          href={item.externalUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-xl bg-primary-50 border border-primary-200 px-3.5 py-2 text-xs font-bold text-primary-700 hover:bg-primary-100 transition-colors"
                        >
                          Open
                          <ExternalLink className="size-3.5" />
                        </a>
                      ) : (
                        <Link
                          href={item.href || '/dashboard'}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-primary-50 border border-primary-200 px-3.5 py-2 text-xs font-bold text-primary-700 hover:bg-primary-100 transition-colors"
                        >
                          Open
                        </Link>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setMoveModalCurrentColId(item.collectionId);
                          setMoveModalIds([item.id]);
                        }}
                        className="rounded-xl p-2 text-dark-400 hover:bg-dark-100 hover:text-dark-700 transition-colors"
                        title="Move to collection"
                        aria-label={`Move ${item.title} to collection`}
                      >
                        <FolderInput className="size-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleRemoveSingle(item)}
                        className="rounded-xl p-2 text-dark-400 hover:bg-rose-50 hover:text-rose-600 transition-colors"
                        title="Remove bookmark"
                        aria-label={`Remove bookmark: ${item.title}`}
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* ─── Modals ────────────────────────────────────────────────────────── */}
      <CollectionFormModal
        open={collectionModalOpen}
        editingCollection={editingCollection}
        onClose={() => setCollectionModalOpen(false)}
        onSaved={fetchBookmarks}
      />

      <MoveToCollectionModal
        open={Boolean(moveModalIds && moveModalIds.length > 0)}
        bookmarkIds={moveModalIds || []}
        collections={collections}
        currentCollectionId={moveModalCurrentColId}
        onClose={() => setMoveModalIds(null)}
        onMoved={() => {
          setSelectMode(false);
          setSelectedIds([]);
          fetchBookmarks();
        }}
      />

      <McqReviseModal
        item={reviseItem}
        onClose={() => setReviseItem(null)}
        onRemoveBookmark={handleRemoveSingle}
      />

      <PracticeRunnerModal
        open={practiceOpen}
        items={practiceItems}
        onClose={() => setPracticeOpen(false)}
      />

      <SaveFromLibraryModal
        open={libraryModalOpen}
        onClose={() => setLibraryModalOpen(false)}
        onChanged={fetchBookmarks}
      />
    </div>
  );
}
