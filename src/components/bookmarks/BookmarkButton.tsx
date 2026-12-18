"use client";

import React, { useCallback, useEffect, useState } from 'react';
import { Bookmark } from 'lucide-react';
import type { BookmarkItemType } from './types';

export function useResourceBookmarks() {
  const [savedKeys, setSavedKeys] = useState<Set<string>>(new Set());

  useEffect(() => {
    let active = true;
    fetch('/api/bookmarks?includeResources=true')
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!active || !json?.items) return;
        const keys = new Set<string>(
          (json.items as Array<{ itemType: string; itemId: string }>).map(
            (i) => `${i.itemType}:${i.itemId}`
          )
        );
        setSavedKeys(keys);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  const isBookmarked = useCallback(
    (itemType: BookmarkItemType, itemId: string) => savedKeys.has(`${itemType}:${itemId}`),
    [savedKeys]
  );

  const toggleBookmark = useCallback(
    async (itemType: BookmarkItemType, itemId: string) => {
      const key = `${itemType}:${itemId}`;
      const wasSaved = savedKeys.has(key);

      setSavedKeys((prev) => {
        const next = new Set(prev);
        if (wasSaved) next.delete(key);
        else next.add(key);
        return next;
      });

      try {
        const res = await fetch('/api/bookmarks', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ itemType, itemId }),
        });
        if (!res.ok) {
          throw new Error('Failed to toggle bookmark');
        }
        const json = await res.json();
        setSavedKeys((prev) => {
          const next = new Set(prev);
          if (json.bookmarked) next.add(key);
          else next.delete(key);
          return next;
        });
      } catch {
        setSavedKeys((prev) => {
          const next = new Set(prev);
          if (wasSaved) next.add(key);
          else next.delete(key);
          return next;
        });
      }
    },
    [savedKeys]
  );

  return { isBookmarked, toggleBookmark };
}

interface BookmarkButtonProps {
  bookmarked: boolean;
  onToggle: () => void;
  label?: string;
  variant?: 'icon' | 'pill';
  className?: string;
}

export function BookmarkButton({
  bookmarked,
  onToggle,
  label = 'Bookmark',
  variant = 'icon',
  className = '',
}: BookmarkButtonProps) {
  const handleClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onToggle();
  };

  if (variant === 'pill') {
    return (
      <button
        type="button"
        onClick={handleClick}
        aria-pressed={bookmarked}
        aria-label={bookmarked ? `Remove ${label} bookmark` : `Bookmark ${label}`}
        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors ${
          bookmarked
            ? 'border-primary-200 bg-primary-50 text-primary-700 hover:bg-primary-100'
            : 'border-dark-200 bg-white text-dark-600 hover:bg-dark-50'
        } ${className}`}
      >
        <Bookmark className={`size-3.5 ${bookmarked ? 'fill-current' : ''}`} />
        {bookmarked ? 'Saved' : 'Save'}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-pressed={bookmarked}
      title={bookmarked ? 'Remove bookmark' : 'Save bookmark'}
      aria-label={bookmarked ? `Remove ${label} bookmark` : `Bookmark ${label}`}
      className={`inline-grid size-8 place-items-center rounded-lg border transition-colors ${
        bookmarked
          ? 'border-primary-200 bg-primary-50 text-primary-600 hover:bg-primary-100'
          : 'border-dark-200 bg-white text-dark-400 hover:bg-dark-50 hover:text-dark-700'
      } ${className}`}
    >
      <Bookmark className={`size-4 ${bookmarked ? 'fill-current' : ''}`} />
    </button>
  );
}

let sharedKeysPromise: Promise<Set<string>> | null = null;

function loadSharedKeys(): Promise<Set<string>> {
  if (!sharedKeysPromise) {
    sharedKeysPromise = fetch('/api/bookmarks?includeResources=true')
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!json?.items) return new Set<string>();
        return new Set<string>(
          (json.items as Array<{ itemType: string; itemId: string }>).map(
            (i) => `${i.itemType}:${i.itemId}`
          )
        );
      })
      .catch(() => new Set<string>());
  }
  return sharedKeysPromise;
}

export function StandaloneBookmarkButton({
  itemType,
  itemId,
  label,
  variant = 'icon',
  className = '',
}: {
  itemType: BookmarkItemType;
  itemId: string;
  label?: string;
  variant?: 'icon' | 'pill';
  className?: string;
}) {
  const [bookmarked, setBookmarked] = useState(false);

  useEffect(() => {
    let active = true;
    loadSharedKeys().then((keys) => {
      if (active) setBookmarked(keys.has(`${itemType}:${itemId}`));
    });
    return () => {
      active = false;
    };
  }, [itemType, itemId]);

  const handleToggle = async () => {
    const next = !bookmarked;
    setBookmarked(next);
    try {
      const res = await fetch('/api/bookmarks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemType, itemId }),
      });
      if (!res.ok) throw new Error('Failed');
      const json = await res.json();
      setBookmarked(Boolean(json.bookmarked));
      sharedKeysPromise = null;
    } catch {
      setBookmarked(!next);
    }
  };

  return (
    <BookmarkButton
      bookmarked={bookmarked}
      onToggle={handleToggle}
      label={label}
      variant={variant}
      className={className}
    />
  );
}
