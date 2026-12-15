"use client";

import { useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { DesktopSidebarContext } from "@/components/ProtectedDashboard";
import Link from "next/link";
import { ArrowLeft, Maximize, Minimize, PanelLeftClose, PanelLeftOpen } from "lucide-react";

type LessonViewerProps = {
  title: string;
  documentHtml: string;
  children: ReactNode;
};

export default function LessonViewer({ title, documentHtml, children }: LessonViewerProps) {
  const viewer = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState(false);
  const sidebar = useContext(DesktopSidebarContext);

  useEffect(() => {
    function syncFullscreen() {
      setExpanded(document.fullscreenElement === viewer.current);
    }
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape" && !document.fullscreenElement) setExpanded(false);
    }
    document.addEventListener("fullscreenchange", syncFullscreen);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("fullscreenchange", syncFullscreen);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  function toggleFullscreen() {
    if (expanded) {
      if (document.fullscreenElement === viewer.current) {
        void document.exitFullscreen();
      } else {
        setExpanded(false);
      }
      return;
    }
    // Keep the viewport-filling layout even if browser fullscreen is unavailable.
    setExpanded(true);
    viewer.current?.requestFullscreen?.().catch(() => {});
  }

  return (
    <div
      ref={viewer}
      className={expanded
        ? "fixed inset-0 z-[9999] flex flex-col bg-dark-50"
        : "mx-auto max-w-[1440px] space-y-4 p-4 sm:p-6"}
    >
      <div className={expanded
        ? "flex shrink-0 items-center gap-3 border-b border-dark-200 bg-white px-3 py-1.5"
        : "flex items-center justify-between gap-2"}>
        {expanded ? (
          <span className="flex-1 truncate text-sm font-bold text-dark-900">{title}</span>
        ) : (
          <Link href="/dashboard/lessons" className="inline-flex items-center gap-2 text-sm font-bold text-primary-700 hover:underline">
            <ArrowLeft size={16} aria-hidden="true" /> All lessons
          </Link>
        )}
        <div className="flex shrink-0 items-center gap-2">
          {!expanded && sidebar && (
            <button
              type="button"
              onClick={sidebar.toggleSidebar}
              aria-expanded={!sidebar.sidebarHidden}
              className="hidden items-center gap-2 rounded-lg border border-dark-200 bg-white px-3 py-2 text-sm font-semibold text-dark-700 hover:bg-dark-100 lg:inline-flex"
            >
              {sidebar.sidebarHidden ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
              {sidebar.sidebarHidden ? "Expand sidebar" : "Collapse sidebar"}
            </button>
          )}
          <button
            type="button"
            onClick={toggleFullscreen}
            className="inline-flex items-center gap-2 rounded-lg bg-primary-700 px-3 py-2 text-sm font-semibold text-white hover:bg-primary-800"
          >
            {expanded ? <Minimize size={16} /> : <Maximize size={16} />}
            {expanded ? "Exit full screen" : "Full screen"}
          </button>
        </div>
      </div>
      <div hidden={expanded}>{children}</div>
      <iframe
        title={title}
        sandbox="allow-scripts"
        referrerPolicy="no-referrer"
        srcDoc={documentHtml}
        className={expanded
          ? "block min-h-0 w-full flex-1 border-0 bg-white"
          : "block h-[76dvh] min-h-[400px] w-full rounded-2xl border border-dark-200 bg-white"}
      />
    </div>
  );
}
