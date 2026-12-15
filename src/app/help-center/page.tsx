"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Search,
  Plus,
  FileText,
  HelpCircle,
  ChevronRight,
  CheckCircle2,
  Clock,
  Ticket as TicketIcon,
  Loader2,
  LogIn,
} from "lucide-react";
import DynamicNavbar from "@/components/DynamicNavbar";
import FooterSection from "@/components/landing/FooterSection";
import {
  McqpModal,
  McqpToast,
  mcqpFmtTime,
} from "@/components/mobile-pages/MobilePageShell";

type TicketMessage = {
  id: string;
  senderType: string;
  who: string;
  text: string;
  at: string;
};

type Ticket = {
  id: string;
  ticketCode: string;
  category: string;
  subject: string;
  status: "Open" | "In progress" | "Resolved";
  createdAt: string;
  updatedAt: string;
  messages: TicketMessage[];
};

type HelpFaq = {
  id: string;
  category: string;
  question: string;
  answer: string;
};

const FALLBACK_CATEGORIES = [
  "Account",
  "Learning",
  "Tests",
  "XP & rewards",
  "Payments",
  "Downloads",
  "Technical",
];

export default function HelpCenterPage() {
  const [query, setQuery] = useState("");
  const [cat, setCat] = useState("All");
  const [faqs, setFaqs] = useState<HelpFaq[]>([]);
  const [loadingFaqs, setLoadingFaqs] = useState(true);

  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  const [loadingTickets, setLoadingTickets] = useState(true);

  const [selectedFaq, setSelectedFaq] = useState<HelpFaq | null>(null);
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [newModalOpen, setNewModalOpen] = useState(false);
  const [replyText, setReplyText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const ticketSectionRef = useRef<HTMLElement | null>(null);

  const [newCategory, setNewCategory] = useState(FALLBACK_CATEGORIES[0]);
  const [newSubject, setNewSubject] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newAttachmentName, setNewAttachmentName] = useState("");
  const [guestName, setGuestName] = useState("");
  const [guestEmail, setGuestEmail] = useState("");

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3400);
  };

  const loadFaqs = useCallback(async () => {
    setLoadingFaqs(true);
    try {
      const res = await fetch("/api/help-center/faqs", { cache: "no-store" });
      const json = await res.json();
      if (res.ok && Array.isArray(json.data)) {
        setFaqs(json.data);
      }
    } catch {
      showToast("Failed to load help articles");
    } finally {
      setLoadingFaqs(false);
    }
  }, []);

  const loadTickets = useCallback(async () => {
    setLoadingTickets(true);
    try {
      const res = await fetch("/api/help-center/tickets", { cache: "no-store" });
      const json = await res.json();
      if (res.ok) {
        setAuthenticated(Boolean(json.authenticated));
        setTickets(Array.isArray(json.data) ? json.data : []);
      } else {
        showToast(json.error || "Failed to load support tickets");
      }
    } catch {
      showToast("Failed to load support tickets");
    } finally {
      setLoadingTickets(false);
    }
  }, []);

  useEffect(() => {
    loadFaqs();
    loadTickets();
  }, [loadFaqs, loadTickets]);

  const faqCategories = Array.from(new Set(faqs.map((f) => f.category)));
  const categories = ["All", ...(faqCategories.length ? faqCategories : FALLBACK_CATEGORIES)];
  const ticketCategories = faqCategories.length ? faqCategories : FALLBACK_CATEGORIES;

  const qLower = query.trim().toLowerCase();
  const filteredFaqs = faqs.filter(
    (f) =>
      (cat === "All" || f.category === cat) &&
      `${f.category} ${f.question} ${f.answer}`.toLowerCase().includes(qLower)
  );

  const selectedTicket = tickets.find((t) => t.id === selectedTicketId) || null;

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    const subj = newSubject.trim();
    const desc = newDescription.trim();
    if (!subj || !desc) {
      showToast("Enter a subject and description");
      return;
    }
    if (authenticated === false && !guestEmail.trim()) {
      showToast("Enter your email address so support can reach you");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/help-center/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category: newCategory,
          subject: subj,
          description: desc,
          attachmentName: newAttachmentName || undefined,
          guestName: !authenticated ? guestName.trim() : undefined,
          guestEmail: !authenticated ? guestEmail.trim() : undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Failed to create ticket");
        return;
      }

      const created: Ticket = json.data;
      if (authenticated) {
        setTickets((prev) => [created, ...prev]);
      }
      setNewModalOpen(false);
      setNewSubject("");
      setNewDescription("");
      setNewAttachmentName("");
      setGuestName("");
      setGuestEmail("");
      showToast(`Ticket submitted: ${created.ticketCode}`);
    } catch {
      showToast("Network error while submitting ticket");
    } finally {
      setSubmitting(false);
    }
  };

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket) return;
    const text = replyText.trim();
    if (!text) {
      showToast("Enter a reply");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/help-center/tickets/${selectedTicket.id}/reply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Failed to send reply");
        return;
      }
      const updated: Ticket = json.data;
      setTickets((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      setReplyText("");
      showToast("Reply sent");
    } catch {
      showToast("Network error while sending reply");
    } finally {
      setSubmitting(false);
    }
  };

  const handleReopen = async (id: string) => {
    setSubmitting(true);
    try {
      const res = await fetch(`/api/help-center/tickets/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reopen" }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Failed to reopen ticket");
        return;
      }
      const updated: Ticket = json.data;
      setTickets((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      showToast("Ticket reopened");
    } catch {
      showToast("Network error while reopening ticket");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-dark-50 text-dark-900">
      <DynamicNavbar />

      <main className="flex-1 pt-24 pb-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          {/* Hero */}
          <section className="bg-gradient-to-br from-primary-600 via-primary-700 to-primary-900 rounded-[28px] p-6 sm:p-8 lg:p-10 text-white shadow-xl shadow-primary-900/15 relative overflow-hidden">
            <div className="absolute -right-20 -top-20 w-72 h-72 rounded-full bg-white/10 blur-3xl pointer-events-none" />
            <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="space-y-2 max-w-xl">
                <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-xs font-bold uppercase tracking-widest text-primary-100">
                  Help Center
                </span>
                <h1 className="text-3xl lg:text-4xl font-display font-extrabold tracking-tight">
                  How can we help you?
                </h1>
                <p className="text-primary-100 text-sm sm:text-base">
                  Find answers, report an issue, and track your support requests without losing focus on your preparation.
                </p>
              </div>
              <div className="w-full lg:max-w-md space-y-3">
                <div className="flex items-center gap-3 bg-white rounded-2xl px-4 py-1.5 shadow-lg text-dark-900">
                  <Search className="w-5 h-5 text-dark-400 shrink-0" />
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    aria-label="Search help articles"
                    placeholder="Search help articles…"
                    className="w-full py-2.5 bg-transparent text-sm outline-none placeholder:text-dark-400"
                  />
                </div>
                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={() => setNewModalOpen(true)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-primary-700 font-bold text-sm hover:bg-primary-50 transition-colors shadow-sm"
                  >
                    <Plus className="w-4 h-4" /> Raise a ticket
                  </button>
                  <button
                    type="button"
                    onClick={() => ticketSectionRef.current?.scrollIntoView({ behavior: "smooth" })}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-bold text-sm transition-colors border border-white/20"
                  >
                    <FileText className="w-4 h-4" /> My tickets ({tickets.length})
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* Main 2-column laptop layout */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left: Help Topics */}
            <section className="lg:col-span-7 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-display font-bold text-dark-900">Browse help topics</h2>
                <button
                  type="button"
                  onClick={() => {
                    setCat("All");
                    setQuery("");
                  }}
                  className="text-sm font-bold text-primary-600 hover:text-primary-700"
                >
                  View all
                </button>
              </div>

              <div className="flex gap-2 overflow-x-auto pb-1 hide-scrollbar">
                {categories.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-pressed={cat === c}
                    onClick={() => setCat(c)}
                    className={`whitespace-nowrap px-4 py-2 rounded-full text-xs font-bold border transition-all ${
                      cat === c
                        ? "bg-primary-600 border-primary-600 text-white shadow-sm"
                        : "bg-white border-dark-200 text-dark-600 hover:border-primary-300"
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>

              <div className="space-y-3">
                {loadingFaqs ? (
                  <div className="bg-white border border-dark-100 rounded-2xl p-10 text-center space-y-2">
                    <Loader2 className="w-7 h-7 text-primary-600 animate-spin mx-auto" />
                    <p className="text-sm font-semibold text-dark-500">Loading help articles…</p>
                  </div>
                ) : filteredFaqs.length ? (
                  filteredFaqs.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setSelectedFaq(f)}
                      className="w-full text-left bg-white hover:border-primary-300 border border-dark-100 rounded-2xl p-4 shadow-sm transition-all flex items-center gap-4 group"
                    >
                      <div className="w-11 h-11 rounded-xl bg-primary-50 text-primary-600 flex items-center justify-center shrink-0 group-hover:bg-primary-100 transition-colors">
                        <HelpCircle className="w-5 h-5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-bold text-dark-900 text-sm sm:text-base group-hover:text-primary-700 transition-colors">
                          {f.question}
                        </p>
                        <p className="text-xs font-semibold text-dark-400 mt-0.5">{f.category}</p>
                      </div>
                      <ChevronRight className="w-5 h-5 text-dark-300 group-hover:text-primary-600 shrink-0" />
                    </button>
                  ))
                ) : (
                  <div className="bg-white border border-dark-100 rounded-2xl p-10 text-center space-y-2">
                    <Search className="w-8 h-8 text-dark-300 mx-auto" />
                    <p className="font-bold text-dark-900">No matching articles</p>
                    <p className="text-sm text-dark-500">Try another keyword or raise a ticket.</p>
                  </div>
                )}
              </div>
            </section>

            {/* Right: Support Tickets */}
            <section ref={ticketSectionRef} className="lg:col-span-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-display font-bold text-dark-900">Your support tickets</h2>
                <button
                  type="button"
                  onClick={() => setNewModalOpen(true)}
                  className="text-sm font-bold text-primary-600 hover:text-primary-700"
                >
                  New ticket +
                </button>
              </div>

              <div className="grid grid-cols-3 gap-3">
                {(["Open", "In progress", "Resolved"] as const).map((s, i) => (
                  <div
                    key={s}
                    className="bg-white border border-dark-100 rounded-2xl p-4 shadow-sm space-y-2"
                  >
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                        i === 2
                          ? "bg-emerald-50 text-emerald-600"
                          : i === 1
                          ? "bg-amber-50 text-amber-600"
                          : "bg-primary-50 text-primary-600"
                      }`}
                    >
                      {i === 2 ? (
                        <CheckCircle2 className="w-4 h-4" />
                      ) : i === 1 ? (
                        <Clock className="w-4 h-4" />
                      ) : (
                        <TicketIcon className="w-4 h-4" />
                      )}
                    </div>
                    <div>
                      <p className="text-2xl font-display font-extrabold text-dark-900">
                        {tickets.filter((t) => t.status === s).length}
                      </p>
                      <p className="text-xs font-semibold text-dark-500">{s}</p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-3">
                {loadingTickets ? (
                  <div className="bg-white border border-dark-100 rounded-2xl p-8 text-center space-y-2">
                    <Loader2 className="w-6 h-6 text-primary-600 animate-spin mx-auto" />
                    <p className="text-sm font-semibold text-dark-500">Loading your tickets…</p>
                  </div>
                ) : authenticated === false ? (
                  <div className="bg-white border border-dark-100 rounded-2xl p-7 text-center space-y-3">
                    <LogIn className="w-7 h-7 text-primary-600 mx-auto" />
                    <div>
                      <p className="font-bold text-dark-900">Sign in to track your tickets</p>
                      <p className="text-sm text-dark-500 mt-1">
                        You can still raise a ticket as a guest, or sign in to view replies and status updates.
                      </p>
                    </div>
                    <Link
                      href="/login"
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white font-bold text-sm transition-colors"
                    >
                      <LogIn className="w-4 h-4" /> Sign in
                    </Link>
                  </div>
                ) : tickets.length ? (
                  tickets.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setSelectedTicketId(t.id)}
                      className="w-full text-left bg-white hover:border-primary-300 border border-dark-100 rounded-2xl p-4 shadow-sm transition-all flex items-center gap-3 group"
                    >
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-semibold text-dark-400">
                          {t.ticketCode} · {mcqpFmtTime(t.createdAt)}
                        </p>
                        <p className="font-bold text-dark-900 text-sm truncate mt-0.5 group-hover:text-primary-700">
                          {t.subject}
                        </p>
                      </div>
                      <span
                        className={`text-[11px] font-bold px-2.5 py-1 rounded-lg shrink-0 ${
                          t.status === "Resolved"
                            ? "bg-emerald-50 text-emerald-700"
                            : t.status === "In progress"
                            ? "bg-amber-50 text-amber-700"
                            : "bg-primary-50 text-primary-700"
                        }`}
                      >
                        {t.status}
                      </span>
                      <ChevronRight className="w-4 h-4 text-dark-300 group-hover:text-primary-600 shrink-0" />
                    </button>
                  ))
                ) : (
                  <div className="bg-white border border-dark-100 rounded-2xl p-8 text-center space-y-2">
                    <p className="font-bold text-dark-900">No tickets yet</p>
                    <p className="text-sm text-dark-500">Raise a ticket if you need help.</p>
                  </div>
                )}
              </div>

              <div className="bg-primary-50/70 border border-primary-100 rounded-2xl p-4 text-xs text-primary-900 leading-relaxed">
                Support tickets are reviewed by our team. Avoid entering passwords, OTPs, or payment card details.
              </div>
            </section>
          </div>
        </div>
      </main>

      <FooterSection />

      <McqpModal
        open={!!selectedFaq}
        title={selectedFaq?.question || ""}
        onClose={() => setSelectedFaq(null)}
      >
        <p className="text-sm text-dark-700 leading-relaxed">{selectedFaq?.answer}</p>
        <button
          type="button"
          className="w-full py-3 rounded-xl bg-primary-600 hover:bg-primary-700 text-white font-bold text-sm transition-colors"
          onClick={() => {
            setSelectedFaq(null);
            setNewModalOpen(true);
          }}
        >
          Still need help? Raise ticket
        </button>
      </McqpModal>

      <McqpModal
        open={!!selectedTicket}
        title={selectedTicket?.ticketCode || ""}
        onClose={() => {
          setSelectedTicketId(null);
          setReplyText("");
        }}
      >
        {selectedTicket && (
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <h3 className="font-bold text-dark-900">{selectedTicket.subject}</h3>
              <span
                className={`text-xs font-bold px-2.5 py-1 rounded-lg shrink-0 ${
                  selectedTicket.status === "Resolved"
                    ? "bg-emerald-50 text-emerald-700"
                    : selectedTicket.status === "In progress"
                    ? "bg-amber-50 text-amber-700"
                    : "bg-primary-50 text-primary-700"
                }`}
              >
                {selectedTicket.status}
              </span>
            </div>
            <p className="text-xs text-dark-500">
              {selectedTicket.category} · {mcqpFmtTime(selectedTicket.createdAt)}
            </p>
            <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
              {selectedTicket.messages.map((m) => (
                <div
                  key={m.id}
                  className={`rounded-xl p-3.5 space-y-1 border ${
                    m.senderType === "ADMIN"
                      ? "bg-primary-50/70 border-primary-100"
                      : "bg-dark-50 border-dark-100"
                  }`}
                >
                  <p className="text-xs font-bold text-dark-900">{m.who}</p>
                  <p className="text-sm text-dark-700 whitespace-pre-line">{m.text}</p>
                  <p className="text-[11px] text-dark-400">{mcqpFmtTime(m.at)}</p>
                </div>
              ))}
            </div>
            {selectedTicket.status === "Resolved" ? (
              <button
                type="button"
                disabled={submitting}
                className="w-full py-2.5 rounded-xl border border-dark-200 hover:bg-dark-50 font-bold text-sm text-dark-800 disabled:opacity-50"
                onClick={() => handleReopen(selectedTicket.id)}
              >
                {submitting ? "Reopening…" : "Reopen ticket"}
              </button>
            ) : (
              <form onSubmit={handleReply} className="space-y-3">
                <label className="block space-y-1.5">
                  <span className="text-xs font-bold text-dark-700">Reply</span>
                  <textarea
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    required
                    maxLength={1000}
                    rows={3}
                    placeholder="Add more information"
                    className="w-full rounded-xl border border-dark-200 p-3 text-sm outline-none focus:border-primary-500"
                  />
                </label>
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white font-bold text-sm transition-colors disabled:opacity-50"
                >
                  {submitting ? "Sending…" : "Send reply"}
                </button>
              </form>
            )}
          </div>
        )}
      </McqpModal>

      <McqpModal
        open={newModalOpen}
        title="Raise a support ticket"
        onClose={() => setNewModalOpen(false)}
      >
        <form onSubmit={handleCreateTicket} className="space-y-4">
          {authenticated === false && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1.5">
                <span className="text-xs font-bold text-dark-700">Your name</span>
                <input
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  maxLength={100}
                  placeholder="Full name"
                  className="w-full rounded-xl border border-dark-200 px-3 py-2.5 text-sm outline-none focus:border-primary-500"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-bold text-dark-700">Email *</span>
                <input
                  type="email"
                  required
                  value={guestEmail}
                  onChange={(e) => setGuestEmail(e.target.value)}
                  maxLength={150}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-dark-200 px-3 py-2.5 text-sm outline-none focus:border-primary-500"
                />
              </label>
            </div>
          )}
          <label className="block space-y-1.5">
            <span className="text-xs font-bold text-dark-700">Category</span>
            <select
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              className="w-full rounded-xl border border-dark-200 px-3 py-2.5 text-sm bg-white outline-none focus:border-primary-500"
            >
              {ticketCategories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-bold text-dark-700">Subject</span>
            <input
              value={newSubject}
              onChange={(e) => setNewSubject(e.target.value)}
              required
              maxLength={120}
              placeholder="Brief summary"
              className="w-full rounded-xl border border-dark-200 px-3 py-2.5 text-sm outline-none focus:border-primary-500"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-bold text-dark-700">Description</span>
            <textarea
              value={newDescription}
              onChange={(e) => setNewDescription(e.target.value)}
              required
              maxLength={2000}
              rows={4}
              placeholder="What happened? Include steps to reproduce."
              className="w-full rounded-xl border border-dark-200 p-3 text-sm outline-none focus:border-primary-500"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-bold text-dark-700">Attachment (optional, name only)</span>
            <input
              type="file"
              accept="image/*,.pdf"
              onChange={(e) => setNewAttachmentName(e.target.files?.[0]?.name || "")}
              className="w-full text-xs text-dark-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-primary-50 file:text-primary-700 file:font-bold"
            />
          </label>
          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-xl bg-primary-600 hover:bg-primary-700 text-white font-bold text-sm transition-colors disabled:opacity-50"
          >
            {submitting ? "Submitting…" : "Submit ticket"}
          </button>
        </form>
      </McqpModal>

      <McqpToast message={toastMsg} />
    </div>
  );
}
