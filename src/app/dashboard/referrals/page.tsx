"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Share2,
  Copy,
  Users,
  CheckCircle2,
  Ticket,
  Gift,
  Search,
  Loader2,
  Check,
} from "lucide-react";
import {
  McqpModal,
  McqpToast,
  mcqpNiceDate,
} from "@/components/mobile-pages/MobilePageShell";

type ReferralCoupon = {
  id: string;
  code: string;
  discountPercent: number;
  createdAt: string;
};

type ReferredUser = {
  id: string;
  name: string | null;
  createdAt: string;
  planType: string;
};

type FriendStatus = "Qualified" | "Registered";

export default function ReferralsPage() {
  const [loading, setLoading] = useState(true);
  const [referralCode, setReferralCode] = useState<string>("");
  const [referralCount, setReferralCount] = useState<number>(0);
  const [rewards, setRewards] = useState<ReferralCoupon[]>([]);
  const [referredUsers, setReferredUsers] = useState<ReferredUser[]>([]);

  const [tab, setTab] = useState<"Friends" | "Reward history">("Friends");
  const [filter, setFilter] = useState("All");
  const [shareOpen, setShareOpen] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [manualCopyText, setManualCopyText] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3400);
  };

  useEffect(() => {
    let active = true;

    const loadAll = async () => {
      try {
        // Fetch /api/referrals first so referralCode is generated if missing
        const refRes = await fetch("/api/referrals");
        const refJson = await refRes.json();
        if (!active) return;

        if (refJson.success) {
          setReferralCode(refJson.referralCode || "");
          setReferralCount(refJson.referralCount || 0);
          setRewards(Array.isArray(refJson.rewards) ? refJson.rewards : []);
        }

        const usersRes = await fetch("/api/user/referred");
        const usersJson = await usersRes.json();
        if (!active) return;

        if (usersJson.success && Array.isArray(usersJson.referredUsers)) {
          setReferredUsers(usersJson.referredUsers);
        }
      } catch (err) {
        console.error("Failed to fetch referrals:", err);
        if (active) showToast("Could not load referral details");
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadAll();
    return () => {
      active = false;
    };
  }, []);

  const inviteLink = referralCode
    ? `https://mcqprepzone.online/register?referralCode=${encodeURIComponent(referralCode)}`
    : "https://mcqprepzone.online/register";
  const shareMessage = referralCode
    ? `Prepare for government exams with MCQPrepZone! Use my referral code ${referralCode} to get 50% OFF your first Premium Plan:`
    : "Prepare for government exams with MCQPrepZone!";

  const copyText = async (text: string, label = "Copied to clipboard") => {
    if (!text) return;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        showToast(label);
        return;
      }
      const el = document.createElement("textarea");
      el.value = text;
      document.body.append(el);
      el.select();
      const ok = document.execCommand("copy");
      el.remove();
      if (!ok) throw new Error("Copy failed");
      showToast(label);
    } catch {
      setManualCopyText(text);
    }
  };

  const handleCopyCoupon = (code: string) => {
    void copyText(code, `Coupon ${code} copied`);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const handleShare = async () => {
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: "MCQPrepZone",
          text: shareMessage,
          url: inviteLink,
        });
        return;
      } catch (e: unknown) {
        if (e instanceof Error && e.name === "AbortError") return;
      }
    }
    setShareOpen(true);
  };

  const openSocial = (platform: "whatsapp" | "telegram") => {
    const url =
      platform === "whatsapp"
        ? `https://wa.me/?text=${encodeURIComponent(shareMessage + " " + inviteLink)}`
        : `https://t.me/share/url?url=${encodeURIComponent(inviteLink)}&text=${encodeURIComponent(shareMessage)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const friendRecords = useMemo(
    () =>
      referredUsers.map((u) => {
        const isPremium = Boolean(u.planType && u.planType.toLowerCase() !== "free");
        const status: FriendStatus = isPremium ? "Qualified" : "Registered";
        return {
          id: u.id,
          name: u.name || "Learner",
          date: u.createdAt,
          status,
          planType: u.planType,
        };
      }),
    [referredUsers]
  );

  const qualifiedFriendsCount = Math.max(
    referralCount,
    friendRecords.filter((f) => f.status === "Qualified").length
  );

  const filterOptions =
    tab === "Friends" ? ["All", "Qualified", "Registered"] : ["All"];

  const filteredFriends = friendRecords.filter(
    (f) => filter === "All" || f.status === filter
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center h-[60vh] w-full text-dark-500">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-8 h-8 animate-spin text-primary-600" />
          <p className="font-semibold text-sm">Loading your referral rewards…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 lg:p-10 max-w-6xl mx-auto w-full space-y-8">
      {/* Hero */}
      <section className="bg-gradient-to-br from-primary-600 via-primary-700 to-primary-900 rounded-[28px] p-6 sm:p-8 text-white shadow-xl shadow-primary-900/15 relative overflow-hidden">
        <div className="absolute -right-24 -top-24 w-80 h-80 rounded-full bg-white/10 blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col lg:flex-row items-center justify-between gap-8">
          <div className="flex-1 text-center lg:text-left space-y-3">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-xs font-bold uppercase tracking-widest text-primary-100">
              <Gift className="w-3.5 h-3.5" /> Refer &amp; Earn Program
            </span>
            <h1 className="text-3xl lg:text-4xl font-display font-extrabold leading-tight">
              Invite friends. Earn coupons.
            </h1>
            <p className="text-primary-100 text-sm max-w-lg mx-auto lg:mx-0">
              Give friends <strong className="text-white">50% OFF</strong> on their first Premium Plan. Every qualifying referral unlocks up to a{" "}
              <strong className="text-white">100% Free Plan</strong> coupon!
            </p>
            <div className="pt-1 flex flex-wrap justify-center lg:justify-start gap-3">
              <button
                type="button"
                onClick={handleShare}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white text-primary-700 font-bold text-sm hover:bg-primary-50 transition-colors shadow-sm"
              >
                <Share2 className="w-4 h-4" /> Invite friends
              </button>
              <button
                type="button"
                onClick={() => openSocial("whatsapp")}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-bold text-sm border border-white/20 transition-colors"
              >
                WhatsApp
              </button>
              <button
                type="button"
                onClick={() => openSocial("telegram")}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-bold text-sm border border-white/20 transition-colors"
              >
                Telegram
              </button>
            </div>
          </div>

          <div className="w-full max-w-sm bg-white/10 backdrop-blur-xl border border-white/20 p-5 rounded-2xl space-y-3">
            <p className="text-[11px] font-bold uppercase tracking-widest text-primary-100 text-center">
              Your Referral Code
            </p>
            <div className="bg-white text-primary-900 px-4 py-3 rounded-xl text-center font-mono text-2xl font-black tracking-widest shadow-inner">
              {referralCode || "N/A"}
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={!referralCode}
                onClick={() => copyText(referralCode, "Referral code copied")}
                className="inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-primary-500 hover:bg-primary-400 disabled:opacity-50 text-white font-bold text-xs transition-colors"
              >
                <Copy className="w-3.5 h-3.5" /> Copy code
              </button>
              <button
                type="button"
                disabled={!referralCode}
                onClick={() => copyText(inviteLink, "Invite link copied")}
                className="inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 disabled:opacity-50 text-white font-bold text-xs border border-white/20 transition-colors"
              >
                <Copy className="w-3.5 h-3.5" /> Copy link
              </button>
            </div>
            <p className="text-[11px] text-primary-100 break-all text-center opacity-85">
              {inviteLink}
            </p>
          </div>
        </div>
      </section>

      {/* Stats + Milestone */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 grid grid-cols-3 gap-3 sm:gap-4">
          <div className="bg-white border border-dark-100 rounded-2xl p-5 shadow-sm space-y-2">
            <div className="w-10 h-10 rounded-xl bg-primary-50 text-primary-600 flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
            <p className="text-2xl font-display font-extrabold text-dark-900">
              {friendRecords.length}
            </p>
            <p className="text-xs font-semibold text-dark-500">Joined</p>
          </div>
          <div className="bg-white border border-dark-100 rounded-2xl p-5 shadow-sm space-y-2">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <p className="text-2xl font-display font-extrabold text-dark-900">
              {qualifiedFriendsCount}
            </p>
            <p className="text-xs font-semibold text-dark-500">Qualified</p>
          </div>
          <div className="bg-white border border-dark-100 rounded-2xl p-5 shadow-sm space-y-2">
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Ticket className="w-5 h-5" />
            </div>
            <p className="text-2xl font-display font-extrabold text-dark-900">
              {rewards.length}
            </p>
            <p className="text-xs font-semibold text-dark-500">Coupons</p>
          </div>
        </div>

        <section className="lg:col-span-5 bg-white border border-dark-100 rounded-2xl p-5 shadow-sm flex flex-col justify-center space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-dark-900">Milestone progress</h2>
            <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-amber-50 text-amber-700">
              {Math.min(3, qualifiedFriendsCount)} / 3
            </span>
          </div>
          <div className="h-2.5 rounded-full bg-dark-100 overflow-hidden">
            <div
              className="h-full bg-primary-600 rounded-full transition-all duration-300"
              style={{ width: `${Math.min(100, (qualifiedFriendsCount / 3) * 100)}%` }}
            />
          </div>
          <p className="text-xs text-dark-500">
            {qualifiedFriendsCount >= 3
              ? "All 3 referral milestones unlocked (50%, 75%, and 100% Free Plan)!"
              : `${3 - qualifiedFriendsCount} more qualifying referral${
                  3 - qualifiedFriendsCount === 1 ? "" : "s"
                } to unlock a 100% Free Plan coupon.`}
          </p>
        </section>
      </div>

      {/* Main 2-column layout: History & How it works */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Friends / Reward History */}
        <section className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-2">
              {(["Friends", "Reward history"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  aria-pressed={tab === t}
                  onClick={() => {
                    setTab(t);
                    setFilter("All");
                  }}
                  className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold border transition-all ${
                    tab === t
                      ? "bg-primary-600 border-primary-600 text-white shadow-sm"
                      : "bg-white border-dark-200 text-dark-600 hover:border-primary-300"
                  }`}
                >
                  {t}
                  {t === "Friends"
                    ? ` (${friendRecords.length})`
                    : ` (${rewards.length})`}
                </button>
              ))}
            </div>
          </div>

          {filterOptions.length > 1 && (
            <div className="flex gap-2 overflow-x-auto pb-1 hide-scrollbar">
              {filterOptions.map((f) => (
                <button
                  key={f}
                  type="button"
                  aria-pressed={filter === f}
                  onClick={() => setFilter(f)}
                  className={`whitespace-nowrap px-3.5 py-1.5 rounded-full text-xs font-bold border transition-all ${
                    filter === f
                      ? "bg-primary-600 border-primary-600 text-white shadow-sm"
                      : "bg-white border-dark-200 text-dark-600 hover:border-primary-300"
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          )}

          {tab === "Friends" ? (
            <div className="space-y-3">
              {filteredFriends.length ? (
                filteredFriends.map((r) => (
                  <article
                    key={r.id}
                    className="bg-white border border-dark-100 rounded-2xl p-4 shadow-sm flex items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                          r.status === "Qualified"
                            ? "bg-emerald-50 text-emerald-600"
                            : "bg-amber-50 text-amber-600"
                        }`}
                      >
                        <Users className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-bold text-dark-900 text-sm sm:text-base truncate">
                          {r.name}
                        </h3>
                        <p className="text-xs text-dark-400">
                          Joined {mcqpNiceDate(r.date.slice(0, 10))}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`text-xs font-bold px-2.5 py-1 rounded-lg shrink-0 ${
                        r.status === "Qualified"
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-amber-50 text-amber-700"
                      }`}
                    >
                      {r.status === "Qualified" ? "Premium Purchased" : "Registered"}
                    </span>
                  </article>
                ))
              ) : (
                <div className="bg-white border border-dark-100 rounded-2xl p-10 text-center space-y-2">
                  <Search className="w-7 h-7 text-dark-300 mx-auto" />
                  <p className="font-bold text-dark-900">No referrals yet</p>
                  <p className="text-sm text-dark-500">
                    Share your referral code to invite friends and track them here.
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {rewards.length ? (
                rewards.map((reward) => (
                  <article
                    key={reward.id}
                    className="bg-white border border-dark-100 rounded-2xl p-4 shadow-sm flex flex-wrap items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                        <Ticket className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-bold text-dark-900 text-sm sm:text-base">
                          {reward.discountPercent}% OFF Premium Coupon
                        </h3>
                        <p className="text-xs text-dark-500 font-mono">
                          {reward.code} · {mcqpNiceDate(reward.createdAt.slice(0, 10))}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopyCoupon(reward.code)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${
                        copiedCode === reward.code
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-primary-600 hover:bg-primary-700 text-white"
                      }`}
                    >
                      {copiedCode === reward.code ? (
                        <>
                          <Check className="w-3.5 h-3.5" /> Copied
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" /> Copy code
                        </>
                      )}
                    </button>
                  </article>
                ))
              ) : (
                <div className="bg-white border border-dark-100 rounded-2xl p-10 text-center space-y-2">
                  <Ticket className="w-7 h-7 text-dark-300 mx-auto" />
                  <p className="font-bold text-dark-900">No coupons unlocked yet</p>
                  <p className="text-sm text-dark-500">
                    When a referred friend purchases a premium plan, your reward coupon appears here.
                  </p>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Right: How it works & Milestones */}
        <section className="lg:col-span-5 bg-white border border-dark-100 rounded-2xl p-6 shadow-sm space-y-5">
          <h2 className="text-lg font-display font-bold text-dark-900">How it works</h2>
          <div className="space-y-4">
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-primary-50 text-primary-600 flex items-center justify-center shrink-0">
                <Share2 className="w-5 h-5" />
              </div>
              <div>
                <p className="font-bold text-sm text-dark-900">1. Share your link</p>
                <p className="text-xs text-dark-500 mt-0.5">
                  Friends get 50% OFF their first Premium Plan with your code.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <p className="font-bold text-sm text-dark-900">2. Friend joins &amp; upgrades</p>
                <p className="text-xs text-dark-500 mt-0.5">
                  They register with your referral code and purchase a premium plan.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div>
                <p className="font-bold text-sm text-dark-900">3. Unlock milestone coupons</p>
                <p className="text-xs text-dark-500 mt-0.5">
                  1st referral: 50% OFF · 2nd: 75% OFF · 3rd: 100% Free Plan.
                </p>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setRulesOpen(true)}
            className="w-full py-2.5 rounded-xl border border-dark-200 hover:bg-dark-50 font-bold text-sm text-dark-800 transition-colors"
          >
            View referral rules
          </button>
        </section>
      </div>

      <McqpModal open={shareOpen} title="Share invitation" onClose={() => setShareOpen(false)}>
        <p className="text-sm text-dark-700">{shareMessage}</p>
        <p className="text-xs text-dark-400 break-all">{inviteLink}</p>
        <div className="space-y-2.5">
          <button
            type="button"
            onClick={() => copyText(shareMessage + "\n" + inviteLink, "Invitation copied")}
            className="w-full py-2.5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white font-bold text-sm"
          >
            Copy invitation
          </button>
          <button
            type="button"
            onClick={() => openSocial("whatsapp")}
            className="w-full py-2.5 rounded-xl border border-dark-200 hover:bg-dark-50 font-bold text-sm text-dark-800"
          >
            Open WhatsApp
          </button>
          <button
            type="button"
            onClick={() => openSocial("telegram")}
            className="w-full py-2.5 rounded-xl border border-dark-200 hover:bg-dark-50 font-bold text-sm text-dark-800"
          >
            Open Telegram
          </button>
        </div>
      </McqpModal>

      <McqpModal open={rulesOpen} title="Referral rules" onClose={() => setRulesOpen(false)}>
        <div className="space-y-3">
          <div className="bg-dark-50 border border-dark-100 rounded-xl p-3.5 space-y-1">
            <h3 className="text-sm font-bold text-dark-900">Eligibility</h3>
            <p className="text-xs text-dark-600 leading-relaxed">
              A referral is counted as qualified after your referred friend registers with your code and completes a premium plan purchase.
            </p>
          </div>
          <div className="bg-dark-50 border border-dark-100 rounded-xl p-3.5 space-y-1">
            <h3 className="text-sm font-bold text-dark-900">Milestone Coupons</h3>
            <p className="text-xs text-dark-600 leading-relaxed">
              1st qualified referral unlocks a 50% OFF coupon, 2nd unlocks 75% OFF, and 3rd unlocks a 100% Free Plan coupon. Each coupon is single-use at checkout.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setRulesOpen(false)}
          className="w-full py-2.5 rounded-xl border border-dark-200 hover:bg-dark-50 font-bold text-sm text-dark-700"
        >
          Close
        </button>
      </McqpModal>

      <McqpModal
        open={!!manualCopyText}
        title="Copy manually"
        onClose={() => setManualCopyText(null)}
      >
        <label className="block space-y-1.5">
          <span className="text-xs font-bold text-dark-700">Copy this text</span>
          <textarea
            readOnly
            value={manualCopyText || ""}
            rows={3}
            className="w-full rounded-xl border border-dark-200 p-3 text-sm"
          />
        </label>
      </McqpModal>

      <McqpToast message={toastMsg} />
    </div>
  );
}
