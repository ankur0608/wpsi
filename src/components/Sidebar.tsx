"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useUser } from "@/context/UserContext";
import { getUserLevel } from "@/lib/xp";
import XpRankIcon from "./XpRankIcon";
import {
  Home,
  BookOpen,
  ClipboardList,
  FileText,
  Layers,
  LibraryBig,
  Search,
  Users,
  TrendingUp,
  BarChart3,
  Bookmark,
  UserPlus,
  Tag,
  Zap,
  Flame,
  Star,
  ChevronsUpDown,
  X,
  Lock,
  Gift,
  Trophy,
  Download,
  Bell,
  NotebookPen,
} from "lucide-react";

interface SidebarProps {
  desktopHidden: boolean;
  onToggleDesktop?: () => void;
  isOpen: boolean;
  onClose: () => void;
}

export default function Sidebar({ desktopHidden, isOpen, onClose }: SidebarProps) {
  const pathname = usePathname();
  const { user, loading } = useUser();
  const displayName = user?.name?.trim() || "Profile";
  const userNetXP = user?.netXp ?? user?.xp ?? 0;
  const { currentLevel } = getUserLevel(userNetXP);

  const [showExamLockModal, setShowExamLockModal] = React.useState(false);

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (typeof window !== "undefined" && sessionStorage.getItem("examActive") === "true") {
      e.preventDefault();
      setShowExamLockModal(true);
    } else {
      onClose();
    }
  };

  const isActive = (path: string) => {
    if (path === "/exam") {
      return (
        pathname === "/exam" ||
        pathname.startsWith("/subjects") ||
        pathname.startsWith("/topics")
      );
    }
    if (path === "/dashboard") {
      return pathname === "/dashboard";
    }
    return pathname === path || pathname.startsWith(`${path}/`);
  };

  const collapsed = desktopHidden;
  const linkLayout = collapsed ? "lg:justify-center lg:px-0" : "";
  const iconSpacing = collapsed ? "mr-3 lg:mr-0" : "mr-3";
  const hideWhenCollapsed = collapsed ? "lg:hidden" : "";

  return (
    <>
      {/* Mobile Overlay */}
      <div
        className={`fixed inset-0 bg-dark-800/60 backdrop-blur-sm z-40 lg:hidden transition-opacity print:hidden ${
          isOpen ? "opacity-100 visible" : "opacity-0 invisible"
        }`}
        onClick={onClose}
      ></div>

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 w-[280px] ${
          collapsed ? "lg:w-[84px]" : "lg:w-[280px]"
        } bg-white border-r border-dark-100 z-50 transform lg:static transition-all duration-300 ease-in-out flex flex-col shadow-2xl lg:shadow-none print:hidden ${
          isOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        {/* Logo section */}
        <div
          className={`h-20 flex items-center px-6 border-b border-dark-100 shrink-0 ${
            collapsed ? "lg:justify-center lg:px-2" : ""
          }`}
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center shadow-lg shadow-primary-500/30 overflow-hidden shrink-0">
              <Image
                src="/logo.jpeg"
                alt="McqPrepZone Logo"
                width={40}
                height={40}
                className="w-full h-full object-cover"
              />
            </div>
            <div className={hideWhenCollapsed}>
              <span className="block font-display font-bold text-xl text-dark-800 leading-none tracking-tight">
                McqPrep<span className="text-primary-600">Zone</span>
              </span>
              <p className="text-[10px] font-bold text-dark-400 uppercase tracking-widest mt-0.5">
                Study Console
              </p>
            </div>
          </div>
          <button
            className="ml-auto lg:hidden text-dark-400 hover:text-dark-600"
            onClick={onClose}
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Navigation items */}
        <div
          className={`flex-1 overflow-y-auto py-6 px-4 hide-scrollbar relative z-10 ${
            collapsed ? "lg:px-3" : ""
          }`}
        >
          <p
            className={`text-[10px] font-bold text-dark-400 mb-3 px-3 uppercase tracking-widest ${hideWhenCollapsed}`}
          >
            Navigation
          </p>
          <nav className="space-y-1">
            <Link
              href="/dashboard"
              title="Dashboard"
              onClick={handleLinkClick}
              className={`sidebar-item ${
                isActive("/dashboard") ? "active" : ""
              } hover:bg-dark-50 font-medium flex items-center px-4 py-3 text-sm rounded-xl group transition-all ${linkLayout}`}
            >
              <Home className={`w-5 h-5 shrink-0 ${iconSpacing} group-hover:text-dark-600 transition-colors`} />
              <span className={hideWhenCollapsed}>Dashboard</span>
            </Link>
            <Link
              href="/exam"
              title="Exam"
              onClick={handleLinkClick}
              className={`sidebar-item ${
                isActive("/exam") ? "active" : ""
              } hover:bg-dark-50 font-medium flex items-center px-4 py-3 text-sm rounded-xl group transition-all ${linkLayout}`}
            >
              <BookOpen className={`w-5 h-5 shrink-0 ${iconSpacing} group-hover:text-dark-600 transition-colors`} />
              <span className={hideWhenCollapsed}>Exam</span>
            </Link>
            <Link
              href="/test"
              title="Mock Tests"
              onClick={handleLinkClick}
              className={`sidebar-item ${
                isActive("/test") ? "active" : ""
              } hover:bg-dark-50 font-medium flex items-center px-4 py-3 text-sm rounded-xl group transition-all ${linkLayout}`}
            >
              <ClipboardList className={`w-5 h-5 shrink-0 ${iconSpacing} group-hover:text-dark-600 transition-colors`} />
              <span className={hideWhenCollapsed}>Mock Tests</span>
            </Link>

            <p
              className={`text-[10px] font-bold text-dark-400 mt-6 mb-3 px-3 uppercase tracking-widest ${hideWhenCollapsed}`}
            >
              Study resources
            </p>
            {collapsed && <div className="hidden lg:block border-t border-dark-100 my-2" />}

            <Link
              href="/notes"
              title="Notes"
              onClick={handleLinkClick}
              aria-current={isActive("/notes") ? "page" : undefined}
              className={`sidebar-item ${
                isActive("/notes") || pathname?.startsWith("/notes/") ? "active" : ""
              } hover:bg-dark-50 font-medium flex items-center px-4 py-3 text-sm rounded-xl group transition-all ${linkLayout}`}
            >
              <NotebookPen className={`w-5 h-5 shrink-0 ${iconSpacing} group-hover:text-dark-600 transition-colors`} />
              <span className={hideWhenCollapsed}>Notes</span>
            </Link>
            <Link
              href="/dashboard/lessons"
              title="Interactive lessons"
              onClick={handleLinkClick}
              aria-current={isActive("/dashboard/lessons") ? "page" : undefined}
              className={`sidebar-item ${
                isActive("/dashboard/lessons") ? "active" : ""
              } hover:bg-dark-50 font-medium flex items-center px-4 py-3 text-sm rounded-xl group transition-all ${linkLayout}`}
            >
              <Layers className={`w-5 h-5 shrink-0 ${iconSpacing} group-hover:text-dark-600 transition-colors`} />
              <span className={hideWhenCollapsed}>Interactive lessons</span>
            </Link>
            <Link
              href="/dashboard/pyqs"
              title="PYQs"
              onClick={handleLinkClick}
              aria-current={isActive("/dashboard/pyqs") ? "page" : undefined}
              className={`sidebar-item ${
                isActive("/dashboard/pyqs") ? "active" : ""
              } hover:bg-dark-50 font-medium flex items-center px-4 py-3 text-sm rounded-xl group transition-all ${linkLayout}`}
            >
              <FileText className={`w-5 h-5 shrink-0 ${iconSpacing} group-hover:text-dark-600 transition-colors`} />
              <span className={hideWhenCollapsed}>PYQs</span>
            </Link>
            <Link
              href="/dashboard/books"
              title="Books & PDFs"
              onClick={handleLinkClick}
              aria-current={isActive("/dashboard/books") ? "page" : undefined}
              className={`sidebar-item ${
                isActive("/dashboard/books") ? "active" : ""
              } hover:bg-dark-50 font-medium flex items-center px-4 py-3 text-sm rounded-xl group transition-all ${linkLayout}`}
            >
              <LibraryBig className={`w-5 h-5 shrink-0 ${iconSpacing} group-hover:text-dark-600 transition-colors`} />
              <span className={hideWhenCollapsed}>Books &amp; PDFs</span>
            </Link>
            <Link
              href="/dashboard/downloads"
              title="Downloads & Offline"
              onClick={handleLinkClick}
              aria-current={isActive("/dashboard/downloads") ? "page" : undefined}
              className={`sidebar-item ${
                isActive("/dashboard/downloads") ? "active" : ""
              } hover:bg-dark-50 font-medium flex items-center px-4 py-3 text-sm rounded-xl group transition-all ${linkLayout}`}
            >
              <Download className={`w-5 h-5 shrink-0 ${iconSpacing} group-hover:text-dark-600 transition-colors`} />
              <span className={hideWhenCollapsed}>Downloads &amp; Offline</span>
            </Link>
            <Link
              href="/dashboard/search"
              title="Global Search"
              onClick={handleLinkClick}
              aria-current={isActive("/dashboard/search") ? "page" : undefined}
              className={`sidebar-item ${
                isActive("/dashboard/search") ? "active" : ""
              } hover:bg-dark-50 font-medium flex items-center px-4 py-3 text-sm rounded-xl group transition-all ${linkLayout}`}
            >
              <Search className={`w-5 h-5 shrink-0 ${iconSpacing} group-hover:text-dark-600 transition-colors`} />
              <span className={hideWhenCollapsed}>Global Search</span>
            </Link>

            <p
              className={`text-[10px] font-bold text-dark-400 mt-6 mb-3 px-3 uppercase tracking-widest ${hideWhenCollapsed}`}
            >
              Community
            </p>
            {collapsed && <div className="hidden lg:block border-t border-dark-100 my-2" />}

            <Link
              href="/detective"
              title="MCQ Detective"
              onClick={handleLinkClick}
              className={`sidebar-item ${
                isActive("/detective") ? "active bg-blue-50 text-blue-700" : ""
              } hover:bg-dark-50 font-medium flex items-center px-4 py-3 text-sm rounded-xl group transition-all ${linkLayout}`}
            >
              <Search
                className={`w-5 h-5 shrink-0 ${iconSpacing} ${
                  isActive("/detective") ? "text-blue-600" : "group-hover:text-dark-600"
                } transition-colors`}
              />
              <span className={hideWhenCollapsed}>MCQ Detective</span>
              <span
                className={`ml-auto bg-blue-600 text-white text-[10px] px-2 py-0.5 rounded-full font-bold ${hideWhenCollapsed}`}
              >
                NEW
              </span>
            </Link>

            <Link
              href="/leaderboard"
              title="Leaderboard"
              onClick={handleLinkClick}
              className={`sidebar-item ${
                isActive("/leaderboard") ? "active" : ""
              } hover:bg-dark-50 font-medium flex items-center px-4 py-3 text-sm rounded-xl group transition-all ${linkLayout}`}
            >
              <Users className={`w-5 h-5 shrink-0 ${iconSpacing} group-hover:text-dark-600 transition-colors`} />
              <span className={hideWhenCollapsed}>Leaderboard</span>
            </Link>
            <Link
              href="/analytics"
              title="Analytics"
              onClick={handleLinkClick}
              className={`sidebar-item ${
                isActive("/analytics") ? "active" : ""
              } hover:bg-dark-50 font-medium flex items-center px-4 py-3 text-sm rounded-xl group transition-all ${linkLayout}`}
            >
              <TrendingUp className={`w-5 h-5 shrink-0 ${iconSpacing} group-hover:text-dark-600 transition-colors`} />
              <span className={hideWhenCollapsed}>Analytics</span>
            </Link>
            <Link
              href="/results"
              title="Results"
              onClick={handleLinkClick}
              className={`sidebar-item ${
                isActive("/results") ? "active" : ""
              } hover:bg-dark-50 font-medium flex items-center px-4 py-3 text-sm rounded-xl group transition-all ${linkLayout}`}
            >
              <BarChart3 className={`w-5 h-5 shrink-0 ${iconSpacing} group-hover:text-dark-600 transition-colors`} />
              <span className={hideWhenCollapsed}>Results</span>
            </Link>
            <Link
              href="/bookmarks"
              title="Saved MCQs"
              onClick={handleLinkClick}
              className={`sidebar-item ${
                isActive("/bookmarks") ? "active" : ""
              } hover:bg-dark-50 font-medium flex items-center px-4 py-3 text-sm rounded-xl group transition-all ${linkLayout}`}
            >
              <Bookmark className={`w-5 h-5 shrink-0 ${iconSpacing} group-hover:text-dark-600 transition-colors`} />
              <span className={hideWhenCollapsed}>Saved MCQs</span>
            </Link>
            <Link
              href="/dashboard/referrals"
              title="Refer & Earn"
              onClick={handleLinkClick}
              className={`sidebar-item ${
                isActive("/dashboard/referrals") ? "active" : ""
              } hover:bg-dark-50 font-medium flex items-center px-4 py-3 text-sm rounded-xl group transition-all ${linkLayout}`}
            >
              <UserPlus className={`w-5 h-5 shrink-0 ${iconSpacing} group-hover:text-dark-600 transition-colors`} />
              <span className={hideWhenCollapsed}>Refer &amp; Earn</span>
            </Link>
            <Link
              href="/dashboard/notifications"
              title="Notifications"
              onClick={handleLinkClick}
              className={`sidebar-item ${
                isActive("/dashboard/notifications") ? "active" : ""
              } hover:bg-dark-50 font-medium flex items-center px-4 py-3 text-sm rounded-xl group transition-all ${linkLayout}`}
            >
              <Bell className={`w-5 h-5 shrink-0 ${iconSpacing} group-hover:text-dark-600 transition-colors`} />
              <span className={hideWhenCollapsed}>Notifications</span>
            </Link>
            <Link
              href="/dashboard/pricing"
              title="Pricing & Plans"
              onClick={handleLinkClick}
              className={`sidebar-item ${
                isActive("/dashboard/pricing") ? "active" : ""
              } hover:bg-dark-50 font-medium flex items-center px-4 py-3 text-sm rounded-xl group transition-all ${linkLayout}`}
            >
              <Tag className={`w-5 h-5 shrink-0 ${iconSpacing} group-hover:text-dark-600 transition-colors`} />
              <span className={hideWhenCollapsed}>Pricing &amp; Plans</span>
            </Link>
          </nav>

          <p
            className={`text-[10px] font-bold text-dark-400 mt-6 mb-3 px-3 uppercase tracking-widest ${hideWhenCollapsed}`}
          >
            Gamification
          </p>
          {collapsed && <div className="hidden lg:block border-t border-dark-100 my-2" />}

          <nav className="space-y-1">
            <Link
              href="/rewards"
              title="XP Store"
              onClick={handleLinkClick}
              className={`sidebar-item ${
                isActive("/rewards") ? "active" : ""
              } hover:bg-dark-50 font-medium flex items-center px-4 py-3.5 text-sm rounded-xl group transition-all ${linkLayout}`}
            >
              <Gift className={`w-5 h-5 shrink-0 ${iconSpacing} group-hover:text-dark-600 transition-colors`} />
              <span className={hideWhenCollapsed}>XP Store</span>
              <span
                className={`ml-auto text-[11px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-lg ${hideWhenCollapsed}`}
              >
                {(user?.availableXp ?? 0).toLocaleString("en-IN")} XP
              </span>
            </Link>
            <Link
              href="/xp"
              title="Points & XP"
              onClick={handleLinkClick}
              className={`sidebar-item ${
                isActive("/xp") ? "active" : ""
              } hover:bg-dark-50 font-medium flex items-center px-4 py-3.5 text-sm rounded-xl group transition-all ${linkLayout}`}
            >
              <Zap className={`w-5 h-5 shrink-0 ${iconSpacing} group-hover:text-dark-600 transition-colors`} />
              <span className={hideWhenCollapsed}>Points &amp; XP</span>
            </Link>
            <Link
              href="/streaks"
              title="Streak"
              onClick={handleLinkClick}
              className={`sidebar-item ${
                isActive("/streaks") ? "active" : ""
              } hover:bg-dark-50 font-medium flex items-center px-4 py-3.5 text-sm rounded-xl group transition-all ${linkLayout}`}
            >
              <Flame className={`w-5 h-5 shrink-0 ${iconSpacing} group-hover:text-dark-600 transition-colors`} />
              <span className={hideWhenCollapsed}>Streak</span>
            </Link>
            <Link
              href="/rewards?tab=champion"
              title="Champion Cap"
              onClick={handleLinkClick}
              className={`sidebar-item hover:bg-dark-50 font-medium flex items-center px-4 py-3.5 text-sm rounded-xl group transition-all ${linkLayout}`}
            >
              <Trophy className={`w-5 h-5 shrink-0 ${iconSpacing} group-hover:text-dark-600 transition-colors`} />
              <span className={hideWhenCollapsed}>Champion Cap</span>
            </Link>
            <Link
              href="/leaderboard"
              title="Leaderboard"
              onClick={handleLinkClick}
              className={`sidebar-item ${
                isActive("/leaderboard") ? "active" : ""
              } hover:bg-dark-50 font-medium flex items-center px-4 py-3.5 text-sm rounded-xl group transition-all ${linkLayout}`}
            >
              <Star className={`w-5 h-5 shrink-0 ${iconSpacing} group-hover:text-dark-600 transition-colors`} />
              <span className={hideWhenCollapsed}>Leaderboard</span>
            </Link>
          </nav>
        </div>

        {/* Bottom section */}
        <div className={`p-4 relative z-10 shrink-0 ${collapsed ? "lg:px-3" : ""}`}>
          <Link
            href="/profile"
            title={displayName}
            onClick={handleLinkClick}
            className={`flex items-center p-3 bg-dark-50 rounded-xl border border-dark-200 hover:border-dark-300 transition-colors cursor-pointer group ${
              collapsed ? "lg:justify-center lg:p-2" : ""
            }`}
          >
            <div
              className={`w-9 h-9 shadow-sm rounded-full flex items-center justify-center text-white font-bold ${iconSpacing} text-sm border border-primary-500 uppercase overflow-hidden shrink-0 bg-primary-600 group-hover:bg-primary-700 transition-colors`}
            >
              {loading ? (
                "..."
              ) : user?.image ? (
                <Image
                  src={user.image}
                  alt={displayName}
                  width={32}
                  height={32}
                  className="w-full h-full object-cover"
                />
              ) : (
                displayName.slice(0, 2)
              )}
            </div>
            <div className={`flex-1 ${hideWhenCollapsed}`}>
              <p className="text-[13px] font-bold text-dark-800 leading-tight">
                {loading ? "Loading..." : displayName}
              </p>
              <p className="mb-1 flex items-center gap-1 text-[10px] text-dark-500 font-medium">
                <XpRankIcon rank={currentLevel.name} className="size-3 shrink-0" />{" "}
                {currentLevel.name} (Rank {currentLevel.level})
              </p>
              <div className="inline-block bg-primary-100 text-primary-800 text-[9px] px-2 py-0.5 rounded font-bold uppercase tracking-wider border border-primary-200">
                {user?.planType || "Free"} Plan
              </div>
            </div>
            <ChevronsUpDown className={`w-4 h-4 text-dark-400 group-hover:text-dark-600 ${hideWhenCollapsed}`} />
          </Link>
        </div>
      </aside>

      {/* Exam Lock Modal */}
      {showExamLockModal && (
        <div className="fixed inset-0 z-[10030] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white border border-dark-100 rounded-3xl p-7 max-w-sm w-full shadow-2xl relative overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="absolute top-0 left-0 w-full h-1.5 bg-warning"></div>
            <div className="flex items-center gap-4 mb-5">
              <div className="w-12 h-12 rounded-2xl flex items-center justify-center text-xl bg-warning/10 text-warning">
                <Lock className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-display font-bold text-dark-900">Exam in Progress</h3>
            </div>
            <p className="text-dark-600 text-sm mb-8 leading-relaxed">
              You cannot navigate away while an exam is running. Please submit or finish your exam first.
            </p>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setShowExamLockModal(false)}
                className="px-5 py-2.5 rounded-xl text-sm font-bold uppercase tracking-wider bg-warning text-dark-bg shadow-[0_10px_20px_rgba(245,158,11,0.2)] transition-transform hover:scale-105"
              >
                Return to Exam
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
