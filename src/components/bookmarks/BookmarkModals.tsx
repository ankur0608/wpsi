"use client";

import React, { useEffect, useState } from 'react';
import {
  X,
  FolderPlus,
  FolderInput,
  Check,
  CheckCircle2,
  XCircle,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  Languages,
  Bookmark,
  Search,
  Loader2,
  Trophy,
  RotateCcw,
} from 'lucide-react';
import {
  BookmarkCollection,
  BookmarkItem,
  COLLECTION_COLORS,
  ITEM_TYPE_META,
  LibraryCatalogItem,
} from './types';

/* ─── Create / Rename Collection Modal ───────────────────────────────────── */

interface CollectionFormModalProps {
  open: boolean;
  editingCollection: BookmarkCollection | null;
  onClose: () => void;
  onSaved: () => void;
}

export function CollectionFormModal({
  open,
  editingCollection,
  onClose,
  onSaved,
}: CollectionFormModalProps) {
  const [name, setName] = useState('');
  const [color, setColor] = useState('blue');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setName(editingCollection?.name || '');
      setColor(editingCollection?.color || 'blue');
      setError(null);
    }
  }, [open, editingCollection]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Please enter a collection name.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const url = editingCollection
        ? `/api/bookmarks/collections/${editingCollection.id}`
        : '/api/bookmarks/collections';
      const res = await fetch(url, {
        method: editingCollection ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: trimmed, color }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Failed to save collection.');
        return;
      }
      onSaved();
      onClose();
    } catch {
      setError('Something went wrong. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-dark-900/50 backdrop-blur-xs p-4">
      <div className="w-full max-w-md rounded-2xl bg-white border border-dark-100 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-dark-100">
          <div className="flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-xl bg-primary-50 text-primary-600">
              <FolderPlus className="size-4.5" />
            </span>
            <h2 className="font-display text-lg font-bold text-dark-900">
              {editingCollection ? 'Rename collection' : 'New collection'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-dark-400 hover:bg-dark-100 hover:text-dark-700"
            aria-label="Close"
          >
            <X className="size-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <div>
            <label htmlFor="collection-name" className="block text-xs font-bold uppercase tracking-wider text-dark-500 mb-2">
              Collection name
            </label>
            <input
              id="collection-name"
              type="text"
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Revise before exam, Weak topics"
              className="w-full rounded-xl border border-dark-200 bg-dark-50/50 px-4 py-2.5 text-sm text-dark-900 focus:border-primary-500 focus:bg-white focus:outline-none"
              autoFocus
            />
          </div>

          <div>
            <span className="block text-xs font-bold uppercase tracking-wider text-dark-500 mb-2.5">
              Color tag
            </span>
            <div className="flex items-center gap-2.5">
              {Object.entries(COLLECTION_COLORS).map(([key, val]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setColor(key)}
                  className={`size-8 rounded-full flex items-center justify-center transition-transform ${val.dot} ${
                    color === key ? 'ring-2 ring-offset-2 ring-dark-800 scale-110' : 'opacity-80 hover:opacity-100'
                  }`}
                  aria-label={`Select ${key} color`}
                >
                  {color === key && <Check className="size-4 text-white" />}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <p className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-semibold text-rose-600">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-dark-200 px-4 py-2.5 text-sm font-semibold text-dark-600 hover:bg-dark-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-primary-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-primary-700 disabled:opacity-60"
            >
              {saving && <Loader2 className="size-4 animate-spin" />}
              {editingCollection ? 'Save changes' : 'Create collection'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ─── Move to Collection Modal ───────────────────────────────────────────── */

interface MoveToCollectionModalProps {
  open: boolean;
  bookmarkIds: string[];
  collections: BookmarkCollection[];
  currentCollectionId?: string | null;
  onClose: () => void;
  onMoved: () => void;
}

export function MoveToCollectionModal({
  open,
  bookmarkIds,
  collections,
  currentCollectionId,
  onClose,
  onMoved,
}: MoveToCollectionModalProps) {
  const [selectedId, setSelectedId] = useState<string | null>(currentCollectionId ?? null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setSelectedId(currentCollectionId ?? null);
    }
  }, [open, currentCollectionId]);

  if (!open) return null;

  const handleMove = async () => {
    setSaving(true);
    try {
      const res = await fetch('/api/bookmarks', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'move',
          bookmarkIds,
          collectionId: selectedId,
        }),
      });
      if (res.ok) {
        onMoved();
        onClose();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-dark-900/50 backdrop-blur-xs p-4">
      <div className="w-full max-w-md rounded-2xl bg-white border border-dark-100 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-dark-100">
          <div className="flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-xl bg-primary-50 text-primary-600">
              <FolderInput className="size-4.5" />
            </span>
            <div>
              <h2 className="font-display text-lg font-bold text-dark-900">Move to collection</h2>
              <p className="text-xs text-dark-500">
                {bookmarkIds.length} {bookmarkIds.length === 1 ? 'item' : 'items'} selected
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-dark-400 hover:bg-dark-100 hover:text-dark-700"
            aria-label="Close"
          >
            <X className="size-5" />
          </button>
        </div>

        <div className="p-5 space-y-2 max-h-80 overflow-y-auto">
          <button
            type="button"
            onClick={() => setSelectedId(null)}
            className={`w-full flex items-center justify-between rounded-xl border px-4 py-3 text-left text-sm font-semibold transition-colors ${
              selectedId === null
                ? 'border-primary-500 bg-primary-50/70 text-primary-700'
                : 'border-dark-100 bg-white text-dark-700 hover:bg-dark-50'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <span className="size-2.5 rounded-full bg-dark-300" />
              Uncategorized
            </span>
            {selectedId === null && <Check className="size-4 text-primary-600" />}
          </button>

          {collections.map((col) => {
            const dot = COLLECTION_COLORS[col.color]?.dot || COLLECTION_COLORS.blue.dot;
            const active = selectedId === col.id;
            return (
              <button
                key={col.id}
                type="button"
                onClick={() => setSelectedId(col.id)}
                className={`w-full flex items-center justify-between rounded-xl border px-4 py-3 text-left text-sm font-semibold transition-colors ${
                  active
                    ? 'border-primary-500 bg-primary-50/70 text-primary-700'
                    : 'border-dark-100 bg-white text-dark-700 hover:bg-dark-50'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span className={`size-2.5 rounded-full shrink-0 ${dot}`} />
                  <span className="truncate">{col.name}</span>
                </span>
                <span className="flex items-center gap-2 shrink-0">
                  <span className="text-xs text-dark-400">{col.count}</span>
                  {active && <Check className="size-4 text-primary-600" />}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-end gap-2.5 px-6 py-4 border-t border-dark-100 bg-dark-50/60">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-dark-200 bg-white px-4 py-2 text-sm font-semibold text-dark-600 hover:bg-dark-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleMove}
            className="inline-flex items-center gap-2 rounded-xl bg-primary-600 px-5 py-2 text-sm font-bold text-white hover:bg-primary-700 disabled:opacity-60"
          >
            {saving && <Loader2 className="size-4 animate-spin" />}
            Apply
          </button>
        </div>
      </div>
    </div>
  );
}

/* ─── Interactive Single MCQ Revise Modal ────────────────────────────────── */

interface McqReviseModalProps {
  item: BookmarkItem | null;
  onClose: () => void;
  onRemoveBookmark: (item: BookmarkItem) => void;
}

export function McqReviseModal({ item, onClose, onRemoveBookmark }: McqReviseModalProps) {
  const [selectedOption, setSelectedOption] = useState<'A' | 'B' | 'C' | 'D' | null>(null);
  const [checked, setChecked] = useState(false);
  const [lang, setLang] = useState<'English' | 'Gujarati'>('English');

  useEffect(() => {
    if (item) {
      setSelectedOption(null);
      setChecked(false);
      setLang('English');
    }
  }, [item]);

  if (!item || !item.mcq) return null;

  const mcq = item.mcq;
  const translations = mcq.translations || [];
  const gujaratiVersion =
    mcq.language === 'Gujarati'
      ? mcq
      : translations.find((t) => t.language === 'Gujarati') || null;
  const englishVersion =
    mcq.language !== 'Gujarati'
      ? mcq
      : translations.find((t) => t.language !== 'Gujarati') || mcq;
  const hasBilingual = Boolean(gujaratiVersion && englishVersion && gujaratiVersion !== englishVersion);
  const activeMcq = lang === 'Gujarati' && gujaratiVersion ? gujaratiVersion : englishVersion;

  const options: { key: 'A' | 'B' | 'C' | 'D'; text: string }[] = [
    { key: 'A', text: activeMcq.optionA },
    { key: 'B', text: activeMcq.optionB },
    { key: 'C', text: activeMcq.optionC },
    { key: 'D', text: activeMcq.optionD },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-dark-900/50 backdrop-blur-xs p-4">
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-3xl bg-white border border-dark-100 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-dark-100 shrink-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="rounded-lg bg-primary-50 px-2.5 py-1 text-xs font-bold text-primary-700">
              {item.subject}
            </span>
            <span className="rounded-lg bg-dark-100 px-2.5 py-1 text-xs font-semibold text-dark-600">
              {item.topic}
            </span>
            <span className="rounded-lg bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-700">
              {mcq.difficulty || 'Medium'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {hasBilingual && (
              <button
                type="button"
                onClick={() => setLang((l) => (l === 'English' ? 'Gujarati' : 'English'))}
                className="inline-flex items-center gap-1.5 rounded-xl border border-dark-200 px-3 py-1.5 text-xs font-bold text-dark-700 hover:bg-dark-50"
              >
                <Languages className="size-3.5 text-primary-600" />
                {lang === 'English' ? 'ગુજરાતી' : 'English'}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-dark-400 hover:bg-dark-100 hover:text-dark-700"
              aria-label="Close"
            >
              <X className="size-5" />
            </button>
          </div>
        </div>

        <div className="p-6 overflow-y-auto space-y-5">
          <h3 className="font-display text-lg font-bold text-dark-900 leading-relaxed">
            {activeMcq.question}
          </h3>

          {mcq.imageUrl && (
            <div className="rounded-2xl border border-dark-100 bg-dark-50 p-3">
              <img
                src={mcq.imageUrl}
                alt="Question diagram"
                className="max-h-56 mx-auto rounded-xl object-contain"
              />
            </div>
          )}

          <div className="space-y-2.5">
            {options.map((opt) => {
              const isSelected = selectedOption === opt.key;
              const isCorrect = activeMcq.correctAnswer === opt.key;

              let style = 'border-dark-200 bg-white hover:border-primary-300 hover:bg-primary-50/30 text-dark-800';
              if (checked) {
                if (isCorrect) {
                  style = 'border-emerald-500 bg-emerald-50 text-emerald-900';
                } else if (isSelected && !isCorrect) {
                  style = 'border-rose-400 bg-rose-50 text-rose-900';
                } else {
                  style = 'border-dark-100 bg-dark-50/50 text-dark-400';
                }
              } else if (isSelected) {
                style = 'border-primary-600 bg-primary-50 text-primary-900 ring-1 ring-primary-500';
              }

              return (
                <button
                  key={opt.key}
                  type="button"
                  disabled={checked}
                  onClick={() => setSelectedOption(opt.key)}
                  className={`w-full flex items-center gap-3.5 rounded-2xl border p-4 text-left text-sm font-medium transition-all ${style}`}
                >
                  <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-dark-100/80 text-xs font-extrabold text-dark-700">
                    {opt.key}
                  </span>
                  <span className="flex-1">{opt.text}</span>
                  {checked && isCorrect && <CheckCircle2 className="size-5 shrink-0 text-emerald-600" />}
                  {checked && isSelected && !isCorrect && <XCircle className="size-5 shrink-0 text-rose-500" />}
                </button>
              );
            })}
          </div>

          {checked && (
            <div className="rounded-2xl border border-primary-100 bg-primary-50/60 p-4">
              <p className="text-xs font-extrabold uppercase tracking-wider text-primary-700 mb-1">
                {selectedOption === activeMcq.correctAnswer
                  ? 'Correct answer!'
                  : `Correct option: ${activeMcq.correctAnswer}`}
              </p>
              <p className="text-sm text-dark-700 leading-relaxed">
                {activeMcq.explanation || 'No additional explanation provided for this question.'}
              </p>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 px-6 py-4 border-t border-dark-100 bg-dark-50/60 shrink-0">
          <button
            type="button"
            onClick={() => {
              onRemoveBookmark(item);
              onClose();
            }}
            className="text-xs font-bold text-rose-600 hover:text-rose-700"
          >
            Remove bookmark
          </button>
          <div className="flex items-center gap-2.5">
            {!checked ? (
              <button
                type="button"
                disabled={!selectedOption}
                onClick={() => setChecked(true)}
                className="rounded-xl bg-primary-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-primary-700 disabled:opacity-50"
              >
                Check answer
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setSelectedOption(null);
                  setChecked(false);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-dark-200 bg-white px-4 py-2.5 text-sm font-bold text-dark-700 hover:bg-dark-50"
              >
                <RotateCcw className="size-4" />
                Try again
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─── Active Recall Practice Runner Modal ────────────────────────────────── */

interface PracticeRunnerModalProps {
  open: boolean;
  items: BookmarkItem[];
  onClose: () => void;
}

export function PracticeRunnerModal({ open, items, onClose }: PracticeRunnerModalProps) {
  const mcqItems = items.filter((i) => i.itemType === 'MCQ' && i.mcq);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, 'A' | 'B' | 'C' | 'D'>>({});
  const [checkedMap, setCheckedMap] = useState<Record<string, boolean>>({});
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    if (open) {
      setIndex(0);
      setAnswers({});
      setCheckedMap({});
      setFinished(false);
    }
  }, [open]);

  if (!open || mcqItems.length === 0) return null;

  const current = mcqItems[index];
  const mcq = current?.mcq;
  const selected = current ? answers[current.id] : undefined;
  const isChecked = current ? Boolean(checkedMap[current.id]) : false;

  const correctCount = mcqItems.filter(
    (item) => answers[item.id] && answers[item.id] === item.mcq?.correctAnswer
  ).length;
  const answeredCount = Object.keys(answers).length;
  const accuracy = answeredCount > 0 ? Math.round((correctCount / mcqItems.length) * 100) : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-dark-900/60 backdrop-blur-xs p-4">
      <div className="w-full max-w-2xl max-h-[92vh] flex flex-col rounded-3xl bg-white border border-dark-100 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-dark-100 shrink-0">
          <div className="flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-xl bg-primary-600 text-white">
              <Sparkles className="size-4.5" />
            </span>
            <div>
              <h2 className="font-display text-base font-bold text-dark-900">
                Active Recall Practice
              </h2>
              <p className="text-xs text-dark-500">
                {finished ? 'Session complete' : `Question ${index + 1} of ${mcqItems.length}`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-dark-400 hover:bg-dark-100 hover:text-dark-700"
            aria-label="Close practice"
          >
            <X className="size-5" />
          </button>
        </div>

        {finished ? (
          <div className="p-8 text-center space-y-5">
            <div className="mx-auto grid size-16 place-items-center rounded-2xl bg-amber-50 text-amber-500">
              <Trophy className="size-8" />
            </div>
            <div>
              <h3 className="font-display text-2xl font-extrabold text-dark-900">
                Revision Complete!
              </h3>
              <p className="mt-1 text-sm text-dark-500">
                You reviewed {mcqItems.length} bookmarked {mcqItems.length === 1 ? 'question' : 'questions'}.
              </p>
            </div>
            <div className="grid grid-cols-3 gap-3 max-w-md mx-auto">
              <div className="rounded-2xl border border-dark-100 bg-dark-50 p-3.5">
                <p className="text-xs font-semibold text-dark-500">Correct</p>
                <p className="mt-1 text-xl font-extrabold text-emerald-600">{correctCount}</p>
              </div>
              <div className="rounded-2xl border border-dark-100 bg-dark-50 p-3.5">
                <p className="text-xs font-semibold text-dark-500">Answered</p>
                <p className="mt-1 text-xl font-extrabold text-dark-900">{answeredCount}/{mcqItems.length}</p>
              </div>
              <div className="rounded-2xl border border-dark-100 bg-dark-50 p-3.5">
                <p className="text-xs font-semibold text-dark-500">Score</p>
                <p className="mt-1 text-xl font-extrabold text-primary-600">{accuracy}%</p>
              </div>
            </div>
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setIndex(0);
                  setAnswers({});
                  setCheckedMap({});
                  setFinished(false);
                }}
                className="inline-flex items-center gap-2 rounded-xl border border-dark-200 px-4 py-2.5 text-sm font-bold text-dark-700 hover:bg-dark-50"
              >
                <RotateCcw className="size-4" />
                Restart
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl bg-primary-600 px-6 py-2.5 text-sm font-bold text-white hover:bg-primary-700"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          mcq && (
            <>
              <div className="h-1.5 w-full bg-dark-100 shrink-0">
                <div
                  className="h-full bg-primary-600 transition-all duration-300"
                  style={{ width: `${Math.round(((index + 1) / mcqItems.length) * 100)}%` }}
                />
              </div>

              <div className="p-6 overflow-y-auto space-y-5 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="rounded-lg bg-primary-50 px-2.5 py-1 text-xs font-bold text-primary-700">
                    {current.subject}
                  </span>
                  <span className="rounded-lg bg-dark-100 px-2.5 py-1 text-xs font-semibold text-dark-600">
                    {current.topic}
                  </span>
                </div>

                <h3 className="font-display text-lg font-bold text-dark-900 leading-relaxed">
                  {mcq.question}
                </h3>

                <div className="space-y-2.5">
                  {(['A', 'B', 'C', 'D'] as const).map((key) => {
                    const text = mcq[`option${key}` as const];
                    const isSelected = selected === key;
                    const isCorrect = mcq.correctAnswer === key;

                    let style = 'border-dark-200 bg-white hover:border-primary-300 text-dark-800';
                    if (isChecked) {
                      if (isCorrect) style = 'border-emerald-500 bg-emerald-50 text-emerald-900';
                      else if (isSelected) style = 'border-rose-400 bg-rose-50 text-rose-900';
                      else style = 'border-dark-100 bg-dark-50/50 text-dark-400';
                    } else if (isSelected) {
                      style = 'border-primary-600 bg-primary-50 text-primary-900 ring-1 ring-primary-500';
                    }

                    return (
                      <button
                        key={key}
                        type="button"
                        disabled={isChecked}
                        onClick={() => setAnswers((prev) => ({ ...prev, [current.id]: key }))}
                        className={`w-full flex items-center gap-3.5 rounded-2xl border p-4 text-left text-sm font-medium transition-all ${style}`}
                      >
                        <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-dark-100/80 text-xs font-extrabold text-dark-700">
                          {key}
                        </span>
                        <span className="flex-1">{text}</span>
                        {isChecked && isCorrect && <CheckCircle2 className="size-5 shrink-0 text-emerald-600" />}
                        {isChecked && isSelected && !isCorrect && <XCircle className="size-5 shrink-0 text-rose-500" />}
                      </button>
                    );
                  })}
                </div>

                {isChecked && (
                  <div className="rounded-2xl border border-primary-100 bg-primary-50/60 p-4">
                    <p className="text-xs font-extrabold uppercase tracking-wider text-primary-700 mb-1">
                      {selected === mcq.correctAnswer ? 'Correct!' : `Answer: ${mcq.correctAnswer}`}
                    </p>
                    <p className="text-sm text-dark-700">
                      {mcq.explanation || 'No explanation available.'}
                    </p>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between gap-3 px-6 py-4 border-t border-dark-100 bg-dark-50/60 shrink-0">
                <button
                  type="button"
                  disabled={index === 0}
                  onClick={() => setIndex((i) => Math.max(0, i - 1))}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-dark-200 bg-white px-4 py-2 text-sm font-semibold text-dark-700 hover:bg-dark-50 disabled:opacity-40"
                >
                  <ArrowLeft className="size-4" />
                  Previous
                </button>

                <div className="flex items-center gap-2.5">
                  {!isChecked && (
                    <button
                      type="button"
                      disabled={!selected}
                      onClick={() => setCheckedMap((prev) => ({ ...prev, [current.id]: true }))}
                      className="rounded-xl bg-primary-50 border border-primary-200 px-4 py-2 text-sm font-bold text-primary-700 hover:bg-primary-100 disabled:opacity-50"
                    >
                      Check
                    </button>
                  )}
                  {index < mcqItems.length - 1 ? (
                    <button
                      type="button"
                      onClick={() => setIndex((i) => i + 1)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-primary-600 px-5 py-2 text-sm font-bold text-white hover:bg-primary-700"
                    >
                      Next
                      <ArrowRight className="size-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setFinished(true)}
                      className="rounded-xl bg-emerald-600 px-5 py-2 text-sm font-bold text-white hover:bg-emerald-700"
                    >
                      Finish
                    </button>
                  )}
                </div>
              </div>
            </>
          )
        )}
      </div>
    </div>
  );
}

/* ─── Save from Library Modal ────────────────────────────────────────────── */

interface SaveFromLibraryModalProps {
  open: boolean;
  onClose: () => void;
  onChanged: () => void;
}

export function SaveFromLibraryModal({ open, onClose, onChanged }: SaveFromLibraryModalProps) {
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<LibraryCatalogItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [togglingKey, setTogglingKey] = useState<string | null>(null);

  const loadCatalog = async (search: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/bookmarks/library?q=${encodeURIComponent(search)}`);
      if (res.ok) {
        const json = await res.json();
        setItems(json.items || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) {
      setQuery('');
      loadCatalog('');
    }
  }, [open]);

  if (!open) return null;

  const handleToggle = async (item: LibraryCatalogItem) => {
    const key = `${item.itemType}:${item.itemId}`;
    setTogglingKey(key);
    try {
      const res = await fetch('/api/bookmarks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemType: item.itemType, itemId: item.itemId }),
      });
      if (res.ok) {
        const json = await res.json();
        setItems((prev) =>
          prev.map((x) =>
            x.itemType === item.itemType && x.itemId === item.itemId
              ? { ...x, isBookmarked: Boolean(json.bookmarked) }
              : x
          )
        );
        onChanged();
      }
    } finally {
      setTogglingKey(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-dark-900/50 backdrop-blur-xs p-4">
      <div className="w-full max-w-2xl max-h-[85vh] flex flex-col rounded-3xl bg-white border border-dark-100 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-dark-100 shrink-0">
          <div>
            <h2 className="font-display text-lg font-bold text-dark-900">Save study materials</h2>
            <p className="text-xs text-dark-500">Bookmark mock tests, books, PYQs, and lessons to your library.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-dark-400 hover:bg-dark-100 hover:text-dark-700"
            aria-label="Close"
          >
            <X className="size-5" />
          </button>
        </div>

        <div className="px-6 py-3.5 border-b border-dark-100 shrink-0">
          <div className="flex items-center gap-2.5 rounded-xl border border-dark-200 bg-dark-50/60 px-3.5 py-2">
            <Search className="size-4 text-dark-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                loadCatalog(e.target.value);
              }}
              placeholder="Search mock tests, books, PYQs, lessons..."
              className="w-full bg-transparent text-sm text-dark-800 focus:outline-none"
            />
          </div>
        </div>

        <div className="p-4 overflow-y-auto flex-1 space-y-2">
          {loading ? (
            <div className="py-12 text-center text-sm text-dark-400">Loading study materials...</div>
          ) : items.length === 0 ? (
            <div className="py-12 text-center text-sm text-dark-500">No matching resources found.</div>
          ) : (
            items.map((item) => {
              const meta = ITEM_TYPE_META[item.itemType];
              const key = `${item.itemType}:${item.itemId}`;
              return (
                <div
                  key={key}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-dark-100 p-3.5 hover:border-primary-200 transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className={`rounded-md border px-2 py-0.5 text-[11px] font-bold ${meta.pill}`}>
                        {meta.label}
                      </span>
                      <span className="text-xs font-semibold text-dark-500 truncate">{item.subject}</span>
                    </div>
                    <p className="mt-1 font-display text-sm font-bold text-dark-900 truncate">{item.title}</p>
                    <p className="text-xs text-dark-500 truncate">{item.detail}</p>
                  </div>
                  <button
                    type="button"
                    disabled={togglingKey === key}
                    onClick={() => handleToggle(item)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors shrink-0 ${
                      item.isBookmarked
                        ? 'bg-primary-600 text-white hover:bg-primary-700'
                        : 'border border-dark-200 bg-white text-dark-700 hover:bg-dark-50'
                    }`}
                  >
                    <Bookmark className={`size-3.5 ${item.isBookmarked ? 'fill-current' : ''}`} />
                    {item.isBookmarked ? 'Saved' : 'Save'}
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
