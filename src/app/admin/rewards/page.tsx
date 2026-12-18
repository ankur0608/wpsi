"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Award,
  BookCheck,
  CalendarOff,
  CheckCircle2,
  Clock,
  Crown,
  FileText,
  History,
  Lock,
  LogOut,
  Play,
  RefreshCw,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  UserCheck,
  Users,
} from "lucide-react";

type AdminTab = "students" | "cap" | "violations" | "rules" | "audit";

interface AdminUser {
  id: number;
  email: string;
  name?: string | null;
  role: string;
}

interface StudentListRow {
  id: string;
  name: string;
  email: string;
  availableXp: number;
  netXp: number;
  streak: number;
  pendingCheatingViolations: number;
}

interface CapClaimRow {
  id: string;
  userId: string;
  status: string;
  rejectionReason: string | null;
  submittedAt: string | null;
  reviewedAt: string | null;
  distributedAt: string | null;
  user: {
    id: string;
    name: string;
    email: string;
    netXp: number;
    availableXp: number;
    weeklyMocksCompleted: number;
    weeklyMocks80Plus: number;
    pendingCheatingViolations: number;
  };
}

interface ViolationRow {
  id: string;
  userId: string;
  incidentId: string;
  sourceType: string;
  status: string;
  reason: string;
  createdAt: string;
  user: {
    id: string;
    name: string;
    email: string;
    netXp: number;
  };
}

interface MockTestRow {
  id: string;
  title: string;
  isWeeklyMock: boolean;
  weeklyMockWeek: string | null;
}

interface SubjectRow {
  id: string;
  name: string;
  examId: string | null;
}

interface AuditRow {
  id: string;
  actorId: string;
  action: string;
  targetUserId: string | null;
  ruleVersion: number | null;
  reason: string | null;
  createdAt: string;
}

export default function AdminRewardsPage() {
  const [admin, setAdmin] = useState<AdminUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);

  // Login form
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // Console data
  const [tab, setTab] = useState<AdminTab>("students");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [overview, setOverview] = useState<any>(null);
  const [loadingOverview, setLoadingOverview] = useState(false);
  const [banner, setBanner] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  // Student action forms
  const [adjustAmount, setAdjustAmount] = useState("25");
  const [adjustReason, setAdjustReason] = useState("");
  const [adjustIsCorrection, setAdjustIsCorrection] = useState(false);

  const [subjectId, setSubjectId] = useState("");
  const [subjectReason, setSubjectReason] = useState("");

  const [exemptDate, setExemptDate] = useState("");
  const [exemptType, setExemptType] = useState<"approved_leave" | "technical_failure">("approved_leave");
  const [exemptReason, setExemptReason] = useState("");

  const [flagAction, setFlagAction] = useState<"flag" | "confirm">("flag");
  const [flagReason, setFlagReason] = useState("");

  // Cap review notes per userId
  const [capNotes, setCapNotes] = useState<Record<string, string>>({});
  const [violationNotes, setViolationNotes] = useState<Record<string, string>>({});

  // Policy draft
  const [policyDraft, setPolicyDraft] = useState<{
    dailyCompletionXp: string;
    weeklyMockXp: string;
    weeklyMockBonusXp: string;
    subjectCompletionXp: string;
    streak7Xp: string;
    streak30Xp: string;
    penaltyCheat: string;
    penaltyInactive: string;
    penaltyCommit: string;
    reason: string;
  }>({
    dailyCompletionXp: "10",
    weeklyMockXp: "25",
    weeklyMockBonusXp: "30",
    subjectCompletionXp: "50",
    streak7Xp: "25",
    streak30Xp: "100",
    penaltyCheat: "100",
    penaltyInactive: "25",
    penaltyCommit: "5",
    reason: "",
  });

  const loadOverview = useCallback(async (qParam: string, studentParam: string) => {
    try {
      setLoadingOverview(true);
      const params = new URLSearchParams();
      if (qParam.trim()) params.set("q", qParam.trim());
      if (studentParam) params.set("studentId", studentParam);
      const res = await fetch(`/api/admin/rewards/overview?${params.toString()}`, {
        cache: "no-store",
      });
      if (res.status === 401) {
        setAdmin(null);
        return;
      }
      const json = await res.json();
      if (res.ok && json.success) {
        setOverview(json.data);
        if (json.data.todayIST || !exemptDate) {
          // Initialize exemption date from selectedStudent todayIST if empty
          const istFallback = json.data.selectedStudent?.todayIST;
          if (istFallback && !exemptDate) setExemptDate(istFallback);
        }
        const p = json.data.policy;
        if (p) {
          setPolicyDraft((prev) => ({
            ...prev,
            dailyCompletionXp: String(p.earning?.daily_quiz?.completion_xp ?? 10),
            weeklyMockXp: String(p.earning?.weekly_mock?.completion_xp ?? 25),
            weeklyMockBonusXp: String(p.earning?.weekly_mock?.bonus_xp ?? 30),
            subjectCompletionXp: String(p.earning?.subject_completion?.xp ?? 50),
            streak7Xp: String(p.earning?.streak?.weekly_xp ?? 25),
            streak30Xp: String(p.earning?.streak?.monthly_xp ?? 100),
            penaltyCheat: String(p.penalties?.confirmed_cheating ?? 100),
            penaltyInactive: String(p.penalties?.inactive_7_consecutive_days ?? 25),
            penaltyCommit: String(p.penalties?.miss_committed_daily_challenge ?? 5),
          }));
        }
        if (json.data.subjects?.length > 0 && !subjectId) {
          setSubjectId(json.data.subjects[0].id);
        }
      }
    } catch (e) {
      console.error("Failed to load admin overview:", e);
    } finally {
      setLoadingOverview(false);
    }
  }, [exemptDate, subjectId]);

  useEffect(() => {
    const checkSession = async () => {
      try {
        const res = await fetch("/api/admin/auth/session", { cache: "no-store" });
        if (res.ok) {
          const json = await res.json();
          if (json.success && json.admin) {
            setAdmin(json.admin);
          }
        }
      } catch {
        // unauthenticated
      } finally {
        setAuthChecked(true);
      }
    };
    checkSession();
  }, []);

  useEffect(() => {
    if (!admin) return;
    const t = setTimeout(() => {
      loadOverview(searchQuery, selectedStudentId);
    }, 150);
    return () => clearTimeout(t);
  }, [admin, searchQuery, selectedStudentId, loadOverview]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginLoading(true);
    setLoginError(null);
    try {
      const res = await fetch("/api/admin/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const json = await res.json();
      if (!res.ok) {
        setLoginError(json.error || "Invalid credentials");
        return;
      }
      setAdmin(json.admin);
      setPassword("");
    } catch {
      setLoginError("Network error while signing in");
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/admin/auth/logout", { method: "POST" });
    setAdmin(null);
    setOverview(null);
  };

  const runAction = async (
    key: string,
    url: string,
    payload: Record<string, unknown>,
    successMsg: string
  ) => {
    try {
      setBusyAction(key);
      setBanner(null);
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setBanner({ kind: "err", text: json.error || "Action failed" });
        return false;
      }
      setBanner({ kind: "ok", text: successMsg });
      await loadOverview(searchQuery, selectedStudentId);
      return true;
    } catch {
      setBanner({ kind: "err", text: "Network error while running admin action" });
      return false;
    } finally {
      setBusyAction(null);
    }
  };

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-dark-50 flex items-center justify-center p-6">
        <div className="bg-white rounded-[24px] border border-dark-100 p-8 w-full max-w-md animate-pulse h-64" />
      </div>
    );
  }

  if (!admin) {
    return (
      <div className="min-h-screen bg-dark-50 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-md bg-white rounded-[28px] border border-dark-100 shadow-sm p-6 sm:p-8 space-y-6">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-primary-600 text-white flex items-center justify-center shadow-sm">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-black text-dark-900 font-display">Rewards Admin Console</h1>
              <p className="text-xs text-dark-500">Sign in with your administrator credentials</p>
            </div>
          </div>

          {loginError && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
              {loginError}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-dark-700">Admin Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@example.com"
                className="w-full px-3.5 py-2.5 rounded-xl border border-dark-200 bg-dark-50/50 text-sm text-dark-900 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-dark-700">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter admin password"
                className="w-full px-3.5 py-2.5 rounded-xl border border-dark-200 bg-dark-50/50 text-sm text-dark-900 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
              />
            </div>

            <button
              type="submit"
              disabled={loginLoading}
              className="w-full py-3 rounded-xl bg-primary-600 hover:bg-primary-700 text-white text-sm font-bold transition-colors disabled:opacity-60"
            >
              {loginLoading ? "Verifying..." : "Sign In to Admin Console"}
            </button>
          </form>

          <div className="pt-2 border-t border-dark-100 text-center">
            <Link href="/dashboard" className="text-xs font-semibold text-dark-500 hover:text-dark-800">
              ← Return to Student Dashboard
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const students: StudentListRow[] = overview?.students || [];
  const selectedStudent = overview?.selectedStudent || null;
  const capClaims: CapClaimRow[] = overview?.capClaims || [];
  const pendingViolations: ViolationRow[] = overview?.pendingViolations || [];
  const mockTests: MockTestRow[] = overview?.mockTests || [];
  const subjects: SubjectRow[] = overview?.subjects || [];
  const recentAudits: AuditRow[] = overview?.recentAudits || [];

  return (
    <div className="min-h-screen bg-dark-50 text-dark-900">
      {/* Admin Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-dark-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-primary-600 text-white flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-black text-dark-900 font-display flex items-center gap-2">
                <span>XP &amp; Champion Cap Admin</span>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-primary-50 text-primary-700 border border-primary-100">
                  Policy v{overview?.ruleVersion ?? 1}
                </span>
              </div>
              <div className="text-[11px] text-dark-500">
                {admin.email} · {admin.role}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={busyAction === "scheduler"}
              onClick={async () => {
                setBusyAction("scheduler");
                setBanner(null);
                try {
                  const res = await fetch("/api/admin/rewards/scheduler", { method: "POST" });
                  const json = await res.json();
                  if (!res.ok) {
                    setBanner({ kind: "err", text: json.error || "Scheduler failed" });
                  } else {
                    setBanner({
                      kind: "ok",
                      text: `Scheduler completed for ${json.todayIST}: processed ${json.processedUsers} users (missed commitments & 7-day inactivity).`,
                    });
                    await loadOverview(searchQuery, selectedStudentId);
                  }
                } catch {
                  setBanner({ kind: "err", text: "Network error running scheduler" });
                } finally {
                  setBusyAction(null);
                }
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-dark-900 hover:bg-dark-800 text-white text-xs font-bold transition-colors disabled:opacity-60"
            >
              <Play className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">
                {busyAction === "scheduler" ? "Running..." : "Run IST Schedulers"}
              </span>
            </button>

            {admin.role === "SUPER_ADMIN" && (
              <>
                <Link href="/admin/books" className="rounded-xl bg-primary-600 px-3 py-2 text-xs font-bold text-white">Books</Link>
                <Link href="/admin/pyqs" className="rounded-xl bg-primary-600 px-3 py-2 text-xs font-bold text-white">PYQs</Link>
              </>
            )}
            <button
              type="button"
              onClick={() => loadOverview(searchQuery, selectedStudentId)}
              className="p-2 rounded-xl border border-dark-200 bg-white hover:bg-dark-50 text-dark-600"
              title="Refresh"
            >
              <RefreshCw className={`w-4 h-4 ${loadingOverview ? "animate-spin" : ""}`} />
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-dark-200 bg-white hover:bg-dark-50 text-dark-700 text-xs font-bold"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {banner && (
          <div
            className={`rounded-2xl border px-4 py-3 text-sm font-semibold flex items-start gap-2.5 ${
              banner.kind === "ok"
                ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                : "bg-rose-50 border-rose-200 text-rose-800"
            }`}
          >
            {banner.kind === "ok" ? (
              <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
            ) : (
              <ShieldAlert className="w-4 h-4 mt-0.5 shrink-0" />
            )}
            <span>{banner.text}</span>
          </div>
        )}

        {/* KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-[20px] border border-dark-100 p-4 shadow-sm">
            <div className="text-[11px] font-bold uppercase text-dark-500">Cap Claims Queue</div>
            <div className="text-2xl font-black font-display text-dark-900 mt-1 tabular-nums">
              {capClaims.filter((c) => c.status === "pending_review").length} pending
            </div>
            <div className="text-[11px] text-dark-500 mt-0.5">{capClaims.length} total records</div>
          </div>
          <div className="bg-white rounded-[20px] border border-dark-100 p-4 shadow-sm">
            <div className="text-[11px] font-bold uppercase text-dark-500">Cheating Reviews</div>
            <div className="text-2xl font-black font-display text-rose-600 mt-1 tabular-nums">
              {pendingViolations.length} open
            </div>
            <div className="text-[11px] text-dark-500 mt-0.5">-100 XP only after review</div>
          </div>
          <div className="bg-white rounded-[20px] border border-dark-100 p-4 shadow-sm">
            <div className="text-[11px] font-bold uppercase text-dark-500">Designated Weekly Mocks</div>
            <div className="text-2xl font-black font-display text-primary-600 mt-1 tabular-nums">
              {mockTests.filter((m) => m.isWeeklyMock).length} / {mockTests.length}
            </div>
            <div className="text-[11px] text-dark-500 mt-0.5">Active mock tests</div>
          </div>
          <div className="bg-white rounded-[20px] border border-dark-100 p-4 shadow-sm">
            <div className="text-[11px] font-bold uppercase text-dark-500">Active Policy Version</div>
            <div className="text-2xl font-black font-display text-dark-900 mt-1 tabular-nums">
              v{overview?.ruleVersion ?? 1}
            </div>
            <div className="text-[11px] text-dark-500 mt-0.5">Prospective rule versioning</div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-2 bg-white p-2 rounded-2xl border border-dark-100 shadow-sm">
          {[
            { id: "students" as AdminTab, label: "Students & Wallet", icon: Users },
            {
              id: "cap" as AdminTab,
              label: `Champion Cap (${capClaims.filter((c) => c.status === "pending_review").length})`,
              icon: Crown,
            },
            {
              id: "violations" as AdminTab,
              label: `Cheating Queue (${pendingViolations.length})`,
              icon: ShieldAlert,
            },
            { id: "rules" as AdminTab, label: "Weekly Mocks & Policy", icon: Settings },
            { id: "audit" as AdminTab, label: "Audit Log", icon: FileText },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-colors ${
                  active
                    ? "bg-primary-600 text-white shadow-sm"
                    : "text-dark-600 hover:bg-dark-50"
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* TAB 1: STUDENTS & WALLET */}
        {tab === "students" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Search & Student List */}
            <div className="lg:col-span-5 bg-white rounded-[24px] border border-dark-100 shadow-sm p-5 space-y-4">
              <div className="relative">
                <Search className="w-4 h-4 text-dark-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search student by name, email, ID..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-dark-200 bg-dark-50/50 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                />
              </div>

              <div className="divide-y divide-dark-100">
                {students.length === 0 ? (
                  <div className="py-8 text-center text-xs text-dark-500">No students found.</div>
                ) : (
                  students.map((s) => {
                    const selected = selectedStudentId === s.id;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setSelectedStudentId(s.id)}
                        className={`w-full text-left py-3 px-3 rounded-xl transition-colors flex items-center justify-between gap-3 ${
                          selected ? "bg-primary-50 border border-primary-200" : "hover:bg-dark-50"
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-dark-900 truncate">{s.name}</div>
                          <div className="text-[11px] text-dark-500 truncate">{s.email}</div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-xs font-black text-dark-900 tabular-nums">
                            {s.netXp.toLocaleString()} Merit
                          </div>
                          <div className="text-[11px] text-primary-700 font-semibold tabular-nums">
                            {s.availableXp.toLocaleString()} Wallet · {s.streak}d
                          </div>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            {/* Selected Student Inspector & Actions */}
            <div className="lg:col-span-7 space-y-6">
              {!selectedStudent ? (
                <div className="bg-white rounded-[24px] border border-dark-100 shadow-sm p-10 text-center space-y-2">
                  <UserCheck className="w-8 h-8 text-dark-300 mx-auto" />
                  <div className="text-sm font-bold text-dark-800">Select a student from the list</div>
                  <p className="text-xs text-dark-500">
                    Inspect wallet balance, Net Merit XP, Champion checklist, or grant adjustments, subject completions, exemptions, and violation reviews.
                  </p>
                </div>
              ) : (
                <>
                  {/* Student Summary */}
                  <div className="bg-white rounded-[24px] border border-dark-100 shadow-sm p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h2 className="text-lg font-black text-dark-900 font-display">
                          {selectedStudent.user?.name || "Student"}{" "}
                          <span className="text-xs font-bold text-primary-600 ml-1">
                            {selectedStudent.wallet.rankIcon} {selectedStudent.wallet.rank}
                          </span>
                        </h2>
                        <div className="text-xs text-dark-500">
                          {selectedStudent.user?.email} · ID: {selectedStudent.user?.id}
                        </div>
                      </div>
                      <span className="text-xs font-bold px-3 py-1 rounded-full bg-dark-50 border border-dark-200 capitalize">
                        Cap: {selectedStudent.championCap.status.replace(/_/g, " ")} ({selectedStudent.championCap.metCount}/6)
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-center">
                      <div className="p-3 rounded-xl bg-primary-50 border border-primary-100">
                        <div className="text-[10px] font-bold uppercase text-primary-700">Wallet</div>
                        <div className="text-base font-black text-dark-900 tabular-nums">
                          {selectedStudent.wallet.availableXp}
                        </div>
                      </div>
                      <div className="p-3 rounded-xl bg-dark-50 border border-dark-100">
                        <div className="text-[10px] font-bold uppercase text-dark-500">Net Merit</div>
                        <div className="text-base font-black text-dark-900 tabular-nums">
                          {selectedStudent.wallet.netXp}
                        </div>
                      </div>
                      <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-100">
                        <div className="text-[10px] font-bold uppercase text-emerald-700">Earned</div>
                        <div className="text-base font-black text-emerald-700 tabular-nums">
                          +{selectedStudent.wallet.totalEarnedXp}
                        </div>
                      </div>
                      <div className="p-3 rounded-xl bg-rose-50 border border-rose-100">
                        <div className="text-[10px] font-bold uppercase text-rose-700">Assessed Pen.</div>
                        <div className="text-base font-black text-rose-700 tabular-nums">
                          -{selectedStudent.wallet.totalAssessedPenaltyXp}
                        </div>
                      </div>
                      <div className="p-3 rounded-xl bg-amber-50 border border-amber-100">
                        <div className="text-[10px] font-bold uppercase text-amber-800">Streak</div>
                        <div className="text-base font-black text-amber-900 tabular-nums">
                          {selectedStudent.streaks.currentStreak}d / {selectedStudent.streaks.consistencyScore}%
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Admin Tools Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Manual Adjust / Correction */}
                    <div className="bg-white rounded-[24px] border border-dark-100 shadow-sm p-5 space-y-3">
                      <div className="flex items-center gap-2">
                        <Sliders className="w-4 h-4 text-primary-600" />
                        <h3 className="text-sm font-black text-dark-900 font-display">Manual XP / Correction</h3>
                      </div>
                      <div className="space-y-2.5">
                        <input
                          type="number"
                          value={adjustAmount}
                          onChange={(e) => setAdjustAmount(e.target.value)}
                          placeholder="Integer XP (e.g. 50 or -25)"
                          className="w-full px-3 py-2 rounded-xl border border-dark-200 text-xs font-medium"
                        />
                        <input
                          type="text"
                          value={adjustReason}
                          onChange={(e) => setAdjustReason(e.target.value)}
                          placeholder="Mandatory audit reason..."
                          className="w-full px-3 py-2 rounded-xl border border-dark-200 text-xs font-medium"
                        />
                        <label className="flex items-center gap-2 text-xs text-dark-600 font-medium cursor-pointer">
                          <input
                            type="checkbox"
                            checked={adjustIsCorrection}
                            onChange={(e) => setAdjustIsCorrection(e.target.checked)}
                            className="rounded border-dark-300"
                          />
                          <span>Non-merit correction (adjusts Wallet without changing Earned/Penalty totals)</span>
                        </label>
                        <button
                          type="button"
                          disabled={busyAction === "adjust"}
                          onClick={async () => {
                            const amt = parseInt(adjustAmount, 10);
                            if (!Number.isInteger(amt) || amt === 0 || !adjustReason.trim()) {
                              setBanner({
                                kind: "err",
                                text: "Provide a nonzero integer amount and mandatory audit reason.",
                              });
                              return;
                            }
                            const ok = await runAction(
                              "adjust",
                              "/api/admin/rewards/adjust",
                              {
                                userId: selectedStudent.user.id,
                                amountXp: amt,
                                reason: adjustReason.trim(),
                                isCorrection: adjustIsCorrection,
                              },
                              `Applied ${amt > 0 ? `+${amt}` : amt} XP adjustment to ${selectedStudent.user.name}.`
                            );
                            if (ok) setAdjustReason("");
                          }}
                          className="w-full py-2.5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white text-xs font-bold disabled:opacity-60"
                        >
                          Apply Adjustment
                        </button>
                      </div>
                    </div>

                    {/* Subject Completion */}
                    <div className="bg-white rounded-[24px] border border-dark-100 shadow-sm p-5 space-y-3">
                      <div className="flex items-center gap-2">
                        <BookCheck className="w-4 h-4 text-emerald-600" />
                        <h3 className="text-sm font-black text-dark-900 font-display">
                          Verify Subject Completion (+{overview?.policy?.earning?.subject_completion?.xp ?? 50} XP)
                        </h3>
                      </div>
                      <div className="space-y-2.5">
                        <select
                          value={subjectId}
                          onChange={(e) => setSubjectId(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-dark-200 text-xs font-medium bg-white"
                        >
                          {subjects.length === 0 ? (
                            <option value="">No subjects available</option>
                          ) : (
                            subjects.map((sub) => (
                              <option key={sub.id} value={sub.id}>
                                {sub.name}
                              </option>
                            ))
                          )}
                        </select>
                        <input
                          type="text"
                          value={subjectReason}
                          onChange={(e) => setSubjectReason(e.target.value)}
                          placeholder="Verification note (optional)"
                          className="w-full px-3 py-2 rounded-xl border border-dark-200 text-xs font-medium"
                        />
                        <button
                          type="button"
                          disabled={busyAction === "subject" || !subjectId}
                          onClick={async () => {
                            const ok = await runAction(
                              "subject",
                              "/api/admin/rewards/subject-complete",
                              {
                                userId: selectedStudent.user.id,
                                subjectId,
                                reason: subjectReason.trim() || undefined,
                              },
                              "Subject completion XP granted."
                            );
                            if (ok) setSubjectReason("");
                          }}
                          className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-60"
                        >
                          Award Subject Completion XP
                        </button>
                      </div>
                    </div>

                    {/* Exemptions */}
                    <div className="bg-white rounded-[24px] border border-dark-100 shadow-sm p-5 space-y-3">
                      <div className="flex items-center gap-2">
                        <CalendarOff className="w-4 h-4 text-amber-600" />
                        <h3 className="text-sm font-black text-dark-900 font-display">
                          Grant IST Exemption
                        </h3>
                      </div>
                      <div className="space-y-2.5">
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="date"
                            value={exemptDate}
                            onChange={(e) => setExemptDate(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-dark-200 text-xs font-medium"
                          />
                          <select
                            value={exemptType}
                            onChange={(e) =>
                              setExemptType(e.target.value as "approved_leave" | "technical_failure")
                            }
                            className="w-full px-3 py-2 rounded-xl border border-dark-200 text-xs font-medium bg-white"
                          >
                            <option value="approved_leave">Approved Leave</option>
                            <option value="technical_failure">Technical Failure</option>
                          </select>
                        </div>
                        <input
                          type="text"
                          value={exemptReason}
                          onChange={(e) => setExemptReason(e.target.value)}
                          placeholder="Reason (e.g. server outage or medical leave)"
                          className="w-full px-3 py-2 rounded-xl border border-dark-200 text-xs font-medium"
                        />
                        <button
                          type="button"
                          disabled={busyAction === "exemption"}
                          onClick={async () => {
                            if (!exemptDate || !exemptReason.trim()) {
                              setBanner({ kind: "err", text: "Provide an IST date and reason." });
                              return;
                            }
                            const ok = await runAction(
                              "exemption",
                              "/api/admin/rewards/exemptions",
                              {
                                userId: selectedStudent.user.id,
                                istDate: exemptDate,
                                type: exemptType,
                                reason: exemptReason.trim(),
                              },
                              `Granted ${exemptType.replace("_", " ")} on ${exemptDate}.`
                            );
                            if (ok) setExemptReason("");
                          }}
                          className="w-full py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold disabled:opacity-60"
                        >
                          Save Exemption
                        </button>
                      </div>
                    </div>

                    {/* Flag / Confirm Violation */}
                    <div className="bg-white rounded-[24px] border border-dark-100 shadow-sm p-5 space-y-3">
                      <div className="flex items-center gap-2">
                        <ShieldAlert className="w-4 h-4 text-rose-600" />
                        <h3 className="text-sm font-black text-dark-900 font-display">
                          Flag / Confirm Cheating
                        </h3>
                      </div>
                      <div className="space-y-2.5">
                        <select
                          value={flagAction}
                          onChange={(e) => setFlagAction(e.target.value as "flag" | "confirm")}
                          className="w-full px-3 py-2 rounded-xl border border-dark-200 text-xs font-medium bg-white"
                        >
                          <option value="flag">Flag Suspicious Activity (Hold Cap Review, 0 XP)</option>
                          <option value="confirm">
                            Confirm Cheating (-{overview?.policy?.penalties?.confirmed_cheating ?? 100} XP)
                          </option>
                        </select>
                        <input
                          type="text"
                          value={flagReason}
                          onChange={(e) => setFlagReason(e.target.value)}
                          placeholder="Incident evidence / reason..."
                          className="w-full px-3 py-2 rounded-xl border border-dark-200 text-xs font-medium"
                        />
                        <button
                          type="button"
                          disabled={busyAction === "flag"}
                          onClick={async () => {
                            if (!flagReason.trim()) {
                              setBanner({ kind: "err", text: "Provide an incident reason." });
                              return;
                            }
                            const ok = await runAction(
                              "flag",
                              "/api/admin/rewards/violations",
                              {
                                action: flagAction,
                                userId: selectedStudent.user.id,
                                reason: flagReason.trim(),
                              },
                              flagAction === "confirm"
                                ? "Cheating incident confirmed and penalty assessed."
                                : "Suspicious activity flagged for review."
                            );
                            if (ok) setFlagReason("");
                          }}
                          className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold disabled:opacity-60"
                        >
                          {flagAction === "confirm" ? "Confirm & Deduct -100 XP" : "Create Pending Flag"}
                        </button>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: CHAMPION CAP QUEUE */}
        {tab === "cap" && (
          <div className="bg-white rounded-[24px] border border-dark-100 shadow-sm p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Award className="w-5 h-5 text-amber-500" />
                <h2 className="text-base font-black text-dark-900 font-display">Champion Cap Claims</h2>
              </div>
              <span className="text-xs text-dark-500">
                Requires {(overview?.policy?.champion_cap?.min_net_xp ?? 10000).toLocaleString()}+ Net XP, {overview?.policy?.champion_cap?.min_distinct_active_days ?? 45} active days, {overview?.policy?.champion_cap?.min_weekly_mocks ?? 20} Weekly Mocks ({overview?.policy?.champion_cap?.min_weekly_mocks_score_80_plus ?? 10}+ scoring ≥80%), {overview?.policy?.champion_cap?.min_completed_subjects ?? 5} subjects, 0 pending violations
              </span>
            </div>

            {capClaims.length === 0 ? (
              <div className="py-12 text-center text-sm text-dark-500">
                No Champion Cap claims submitted yet.
              </div>
            ) : (
              <div className="divide-y divide-dark-100">
                {capClaims.map((c) => {
                  const note = capNotes[c.userId] || "";
                  return (
                    <div key={c.id} className="py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-dark-900">{c.user.name}</span>
                          <span className="text-xs text-dark-500">({c.user.email})</span>
                          <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-dark-50 border border-dark-200 capitalize">
                            {c.status.replace(/_/g, " ")}
                          </span>
                        </div>
                        <div className="text-xs text-dark-600 flex flex-wrap gap-x-4 gap-y-1">
                          <span>Net Merit: {c.user.netXp.toLocaleString()} XP</span>
                          <span>Weekly Mocks ≥80%: {c.user.weeklyMocks80Plus}</span>
                          <span>Open Violations: {c.user.pendingCheatingViolations}</span>
                          {c.rejectionReason && (
                            <span className="text-rose-600 font-semibold">
                              Rejection note: {c.rejectionReason}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {(c.status === "pending_review" || c.status === "approved") && (
                          <input
                            type="text"
                            value={note}
                            onChange={(e) =>
                              setCapNotes((prev) => ({ ...prev, [c.userId]: e.target.value }))
                            }
                            placeholder="Review / dispatch note..."
                            className="px-3 py-1.5 rounded-xl border border-dark-200 text-xs w-48"
                          />
                        )}
                        {c.status === "pending_review" && (
                          <>
                            <button
                              type="button"
                              disabled={busyAction === `approve-${c.userId}`}
                              onClick={() =>
                                runAction(
                                  `approve-${c.userId}`,
                                  "/api/admin/rewards/cap/review",
                                  { userId: c.userId, decision: "approved", reason: note || undefined },
                                  `Approved Champion Cap for ${c.user.name}.`
                                )
                              }
                              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              disabled={busyAction === `reject-${c.userId}`}
                              onClick={() => {
                                if (!note.trim()) {
                                  setBanner({ kind: "err", text: "Enter a rejection reason first." });
                                  return;
                                }
                                runAction(
                                  `reject-${c.userId}`,
                                  "/api/admin/rewards/cap/review",
                                  { userId: c.userId, decision: "rejected", reason: note.trim() },
                                  `Rejected Champion Cap for ${c.user.name}.`
                                );
                              }}
                              className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
                            >
                              Reject
                            </button>
                          </>
                        )}
                        {c.status === "approved" && (
                          <button
                            type="button"
                            disabled={busyAction === `dist-${c.userId}`}
                            onClick={() =>
                              runAction(
                                `dist-${c.userId}`,
                                "/api/admin/rewards/cap/distribute",
                                { userId: c.userId, reason: note || "Champion Cap dispatched" },
                                `Marked Champion Cap distributed for ${c.user.name}.`
                              )
                            }
                            className="px-3.5 py-2 rounded-xl bg-primary-600 hover:bg-primary-700 text-white text-xs font-bold"
                          >
                            Mark Distributed
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: CHEATING VIOLATIONS QUEUE */}
        {tab === "violations" && (
          <div className="bg-white rounded-[24px] border border-dark-100 shadow-sm p-6 space-y-4">
            <h2 className="text-base font-black text-dark-900 font-display">
              Pending Cheating &amp; Fair-Play Reviews
            </h2>
            {pendingViolations.length === 0 ? (
              <div className="py-12 text-center text-sm text-dark-500">
                No pending violation flags require review.
              </div>
            ) : (
              <div className="divide-y divide-dark-100">
                {pendingViolations.map((v) => {
                  const note = violationNotes[v.id] || "";
                  return (
                    <div key={v.id} className="py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                      <div className="space-y-1">
                        <div className="text-sm font-bold text-dark-900">
                          {v.user.name} <span className="text-xs text-dark-500">({v.user.email})</span>
                        </div>
                        <div className="text-xs text-dark-700 font-medium">{v.reason}</div>
                        <div className="text-[11px] text-dark-400 font-mono">
                          Incident: {v.incidentId} · Source: {v.sourceType}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          value={note}
                          onChange={(e) =>
                            setViolationNotes((prev) => ({ ...prev, [v.id]: e.target.value }))
                          }
                          placeholder="Review note..."
                          className="px-3 py-1.5 rounded-xl border border-dark-200 text-xs w-44"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            runAction(
                              `confirm-${v.id}`,
                              "/api/admin/rewards/violations",
                              { action: "confirm", violationId: v.id, reason: note || v.reason },
                              `Confirmed cheating penalty (-100 XP) for ${v.user.name}.`
                            )
                          }
                          className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
                        >
                          Confirm (-100 XP)
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            runAction(
                              `clear-${v.id}`,
                              "/api/admin/rewards/violations",
                              { action: "clear", violationId: v.id, reason: note || "Cleared by admin" },
                              `Cleared violation flag for ${v.user.name}.`
                            )
                          }
                          className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                        >
                          Clear Flag
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 4: WEEKLY MOCKS & PROSPECTIVE POLICY */}
        {tab === "rules" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-6 bg-white rounded-[24px] border border-dark-100 shadow-sm p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-black text-dark-900 font-display">
                  Designate Weekly Mocks
                </h2>
                <span className="text-xs text-dark-500">1 XP-eligible Weekly Mock attempt / IST week</span>
              </div>
              <div className="divide-y divide-dark-100 max-h-[460px] overflow-y-auto pr-1">
                {mockTests.map((m) => (
                  <div key={m.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-dark-900 truncate">{m.title}</div>
                      <div className="text-[11px] text-dark-500">
                        {m.isWeeklyMock
                          ? `Designated Weekly Mock${m.weeklyMockWeek ? ` (${m.weeklyMockWeek})` : ""}`
                          : "Standard practice mock (0 XP)"}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        runAction(
                          `mock-${m.id}`,
                          "/api/admin/rewards/rules",
                          { mockTestId: m.id, isWeeklyMock: !m.isWeeklyMock },
                          `${m.title} marked as ${!m.isWeeklyMock ? "Weekly Mock" : "Standard Mock"}.`
                        )
                      }
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 ${
                        m.isWeeklyMock
                          ? "bg-primary-600 text-white"
                          : "bg-dark-100 text-dark-700 hover:bg-dark-200"
                      }`}
                    >
                      {m.isWeeklyMock ? "Weekly Mock ✓" : "Set Weekly"}
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-6 bg-white rounded-[24px] border border-dark-100 shadow-sm p-6 space-y-4">
              <div>
                <h2 className="text-base font-black text-dark-900 font-display">
                  Prospective Policy Rules (v{(overview?.ruleVersion ?? 1) + 1} Draft)
                </h2>
                <p className="text-xs text-dark-500">
                  Changes apply prospectively to new events only; prior ledger records remain stamped at their original rule version.
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                {[
                  { label: "Daily Base XP", key: "dailyCompletionXp" as const },
                  { label: "Weekly Mock Base", key: "weeklyMockXp" as const },
                  { label: "Weekly ≥90% Bonus", key: "weeklyMockBonusXp" as const },
                  { label: "Subject Complete", key: "subjectCompletionXp" as const },
                  { label: "Streak 7d XP", key: "streak7Xp" as const },
                  { label: "Streak 30d XP", key: "streak30Xp" as const },
                  { label: "Cheat Penalty", key: "penaltyCheat" as const },
                  { label: "7d Inactivity", key: "penaltyInactive" as const },
                  { label: "Missed Commit", key: "penaltyCommit" as const },
                ].map((f) => (
                  <label key={f.key} className="space-y-1 block">
                    <span className="font-bold text-dark-600">{f.label}</span>
                    <input
                      type="number"
                      value={policyDraft[f.key]}
                      onChange={(e) =>
                        setPolicyDraft((prev) => ({ ...prev, [f.key]: e.target.value }))
                      }
                      className="w-full px-3 py-2 rounded-xl border border-dark-200 font-bold text-dark-900"
                    />
                  </label>
                ))}
              </div>

              <input
                type="text"
                value={policyDraft.reason}
                onChange={(e) => setPolicyDraft((prev) => ({ ...prev, reason: e.target.value }))}
                placeholder="Mandatory audit reason for publishing new policy version..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-dark-200 text-xs font-medium"
              />

              <button
                type="button"
                disabled={busyAction === "publish-policy"}
                onClick={() => {
                  if (!policyDraft.reason.trim()) {
                    setBanner({ kind: "err", text: "Provide an audit reason before publishing policy updates." });
                    return;
                  }
                  const p = overview?.policy;
                  if (!p) return;
                  runAction(
                    "publish-policy",
                    "/api/admin/rewards/rules",
                    {
                      reason: policyDraft.reason.trim(),
                      policyUpdates: {
                        earning: {
                          ...p.earning,
                          daily_quiz: {
                            ...p.earning.daily_quiz,
                            completion_xp: Number(policyDraft.dailyCompletionXp),
                          },
                          weekly_mock: {
                            ...p.earning.weekly_mock,
                            completion_xp: Number(policyDraft.weeklyMockXp),
                            bonus_xp: Number(policyDraft.weeklyMockBonusXp),
                          },
                          subject_completion: {
                            ...p.earning.subject_completion,
                            xp: Number(policyDraft.subjectCompletionXp),
                          },
                          streak: {
                            ...p.earning.streak,
                            weekly_xp: Number(policyDraft.streak7Xp),
                            monthly_xp: Number(policyDraft.streak30Xp),
                          },
                        },
                        penalties: {
                          ...p.penalties,
                          confirmed_cheating: Number(policyDraft.penaltyCheat),
                          inactive_7_consecutive_days: Number(policyDraft.penaltyInactive),
                          miss_committed_daily_challenge: Number(policyDraft.penaltyCommit),
                        },
                      },
                    },
                    `Published Policy v${(overview?.ruleVersion ?? 1) + 1} prospectively.`
                  );
                }}
                className="w-full py-2.5 rounded-xl bg-dark-900 hover:bg-dark-800 text-white text-xs font-bold"
              >
                Publish Prospective Policy Version
              </button>
            </div>
          </div>
        )}

        {/* TAB 5: AUDIT LOG */}
        {tab === "audit" && (
          <div className="bg-white rounded-[24px] border border-dark-100 shadow-sm p-6 space-y-4">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-primary-600" />
              <h2 className="text-base font-black text-dark-900 font-display">Recent Admin Audit Log</h2>
            </div>
            {recentAudits.length === 0 ? (
              <div className="py-12 text-center text-sm text-dark-500">No admin actions logged yet.</div>
            ) : (
              <div className="divide-y divide-dark-100">
                {recentAudits.map((log) => (
                  <div key={log.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-dark-900">
                        {log.action.replace(/_/g, " ")}{" "}
                        {log.ruleVersion ? (
                          <span className="text-[11px] font-mono text-dark-500">· v{log.ruleVersion}</span>
                        ) : null}
                      </div>
                      <div className="text-xs text-dark-600">{log.reason || "No note"}</div>
                      <div className="text-[11px] text-dark-400">
                        By {log.actorId}
                        {log.targetUserId ? ` · Target user: ${log.targetUserId}` : ""}
                      </div>
                    </div>
                    <div className="text-xs text-dark-500 flex items-center gap-1 shrink-0">
                      <Clock className="w-3.5 h-3.5" />
                      {new Date(log.createdAt).toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
