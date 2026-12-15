"use client";

import React, { useEffect } from "react";
import { X } from "lucide-react";

export function mcqpLoad<T>(key: string, def: T): T {
  if (typeof window === "undefined") return def;
  try {
    const v = localStorage.getItem("mcqp-v3:" + key);
    return v === null ? def : (JSON.parse(v) as T);
  } catch {
    return def;
  }
}

export function mcqpSave<T>(key: string, val: T): boolean {
  if (typeof window === "undefined") return false;
  try {
    localStorage.setItem("mcqp-v3:" + key, JSON.stringify(val));
    return true;
  } catch {
    return false;
  }
}

export function mcqpUid(): string {
  if (typeof globalThis !== "undefined" && globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID();
  }
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

export function mcqpLocalDate(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function mcqpNiceDate(s: string): string {
  return new Date(s + "T12:00:00").toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function mcqpFmtTime(s: string): string {
  return new Date(s).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function McqpModal({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[100] bg-dark-900/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-3xl border border-dark-100 shadow-2xl w-full max-w-lg max-h-[88dvh] overflow-y-auto text-dark-900">
        <div className="sticky top-0 z-10 bg-white/95 backdrop-blur-md flex items-center justify-between px-6 py-4 border-b border-dark-100">
          <h2 className="text-lg font-display font-bold text-dark-900 truncate pr-4">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="w-9 h-9 rounded-xl bg-dark-50 hover:bg-dark-100 text-dark-600 flex items-center justify-center transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-6 space-y-4">{children}</div>
      </div>
    </div>
  );
}

export function McqpToast({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div
      role="status"
      className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[110] bg-dark-900 text-white text-sm font-semibold px-5 py-3 rounded-2xl shadow-xl border border-white/10 max-w-[90vw] text-center"
    >
      {message}
    </div>
  );
}
