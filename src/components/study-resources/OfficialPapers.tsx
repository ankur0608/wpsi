"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, CircleAlert, ExternalLink, FileText, FolderOpen, LoaderCircle, RotateCw, Search, SearchX } from "lucide-react";
import { pyqLanguages, type PublicPyqList } from "@/lib/pyq-types";
import { BookmarkButton, useResourceBookmarks } from "@/components/bookmarks/BookmarkButton";
import styles from "./study-resources.module.css";

type RequestState =
  | { key: string; status: "ready"; result: PublicPyqList }
  | { key: string; status: "error" };

const emptyFilters = { q: "", year: "", language: "", examId: "" };

function CatalogState({ icon, title, description, action, loading }: {
  icon: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  loading?: boolean;
}) {
  return (
    <div className={styles.catalogState}>
      <span className={styles.catalogStateIcon} data-loading={loading || undefined} aria-hidden="true">{icon}</span>
      <div className={styles.catalogStateCopy} role="status">
        <h2>{title}</h2>
        {description && <p>{description}</p>}
      </div>
      {action}
    </div>
  );
}

export default function OfficialPapers({ initialExamId }: { initialExamId: string }) {
  const router = useRouter();
  const [draft, setDraft] = useState({ ...emptyFilters, examId: initialExamId });
  const [filters, setFilters] = useState(draft);
  const [page, setPage] = useState(1);
  const [retry, setRetry] = useState(0);
  const [state, setState] = useState<RequestState | null>(null);
  const { isBookmarked, toggleBookmark } = useResourceBookmarks();
  const params = new URLSearchParams({ page: String(page), limit: "12" });
  for (const [key, value] of Object.entries(filters)) {
    if (value.trim()) params.set(key, value.trim());
  }
  const url = `/api/pyqs?${params}`;
  const requestKey = `${url}:${retry}`;
  const current = state?.key === requestKey ? state : null;
  const examOptions = state?.status === "ready" ? state.result.examOptions : [];
  const examNames = new Map(examOptions.map(exam => [exam.id, exam.name]));

  useEffect(() => {
    const controller = new AbortController();
    void fetch(url, { signal: controller.signal })
      .then(async response => {
        if (response.status === 401) {
          if (!controller.signal.aborted) router.replace("/login");
          return;
        }
        if (!response.ok) throw new Error("Paper catalog request failed.");
        const result: PublicPyqList = await response.json();
        if (!controller.signal.aborted) setState({ key: requestKey, status: "ready", result });
      })
      .catch(() => {
        if (!controller.signal.aborted) setState({ key: requestKey, status: "error" });
      });
    return () => controller.abort();
  }, [requestKey, router, url]);

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setFilters({ ...draft, year: draft.year ? String(Number(draft.year)) : "" });
  }

  function clearFilters() {
    setDraft(emptyFilters);
    setFilters(emptyFilters);
    setPage(1);
  }

  if (current?.status === "ready" && current.result.pagination.total === 0 && examOptions.length === 0) {
    return (
      <CatalogState
        icon={<FolderOpen size={30} />}
        title="No published papers yet."
        description="Previous-year question papers will appear here as they’re published. In the meantime, you can practise with a mock test."
        action={<Link href="/test" className={styles.primary}>Browse mock tests <ArrowRight size={16} aria-hidden="true" /></Link>}
      />
    );
  }

  return (
    <>
      <form className={styles.filters} onSubmit={applyFilters}>
        <div className={styles.filterTop}>
          <label className={styles.search}>
            <Search size={17} aria-hidden="true" />
            <input type="search" maxLength={120} aria-label="Search official papers" placeholder="Search title or description"
              value={draft.q} onChange={event => setDraft({ ...draft, q: event.target.value })} />
          </label>
          <label className={`${styles.select} ${styles.examFilter}`}>Exam
            <select value={draft.examId} onChange={event => setDraft({ ...draft, examId: event.target.value })}>
              <option value="">All exams</option>
              {draft.examId && !examNames.has(draft.examId) && <option value={draft.examId}>{draft.examId}</option>}
              {examOptions.map(exam => <option key={exam.id} value={exam.id}>{exam.name}</option>)}
            </select>
          </label>
          <label className={styles.select}>Year
            <input type="number" inputMode="numeric" min={1900} max={new Date().getFullYear()} placeholder="Any year"
              value={draft.year} onChange={event => setDraft({ ...draft, year: event.target.value })} />
          </label>
          <label className={styles.select}>Language
            <select value={draft.language} onChange={event => setDraft({ ...draft, language: event.target.value })}>
              <option value="">All</option>
              {pyqLanguages.map(language => <option key={language}>{language}</option>)}
            </select>
          </label>
          <button type="submit" className={styles.primary}>Search</button>
          <button type="button" className={styles.button} onClick={clearFilters}>Reset filters</button>
        </div>
      </form>
      {!current && <CatalogState icon={<LoaderCircle size={28} />} title="Loading official papers…" loading />}
      {current?.status === "error" && <CatalogState
        icon={<CircleAlert size={28} />}
        title="Official papers couldn’t be loaded."
        description="Please try loading the catalog again."
        action={<button type="button" className={styles.button} onClick={() => setRetry(value => value + 1)}>
          <RotateCw size={16} aria-hidden="true" /> Try again
        </button>}
      />}
      {current?.status === "ready" && <>
        {current.result.pagination.total > 0 && <p className={styles.resultCount} role="status">
          {current.result.pagination.total} {current.result.pagination.total === 1 ? "paper" : "papers"}
        </p>}
        {current.result.data.length ? <div className={styles.grid}>
          {current.result.data.map(paper => <article className={`${styles.card} ${styles.cardBody}`} key={paper.id}>
            <div className={styles.between}>
              <div className={styles.examIcon}><FileText size={24} aria-hidden="true" /></div>
              <BookmarkButton
                bookmarked={isBookmarked("PYQ", paper.id)}
                onToggle={() => toggleBookmark("PYQ", paper.id)}
                label={paper.title}
              />
            </div>
            <h3>{paper.title}</h3>
            <p className={styles.meta}>{examNames.get(paper.examId) ?? paper.examId} · {paper.year} · {paper.language} · PDF</p>
            {paper.description && <p className={styles.description}>{paper.description}</p>}
            <div className={`${styles.inlineActions} ${styles.examAction}`}>
              <a className={styles.primary} href={paper.pdfUrl} target="_blank" rel="noopener noreferrer">Open PDF <ExternalLink size={14} aria-hidden="true" /></a>
              {paper.answerKeyUrl && <a className={styles.button} href={paper.answerKeyUrl} target="_blank" rel="noopener noreferrer">Answer key</a>}
              {paper.sourceUrl && <a className={styles.button} href={paper.sourceUrl} target="_blank" rel="noopener noreferrer">Source</a>}
            </div>
          </article>)}
        </div> : <CatalogState
          icon={<SearchX size={28} />}
          title={page === 1 ? "No papers match your filters." : "No papers on this page."}
          description={page === 1 ? "Try a different search or clear the filters to see all published papers." : "Use the page controls below to keep browsing."}
          action={page === 1 && <button type="button" className={styles.button} onClick={clearFilters}>Clear filters</button>}
        />}
        {(page > 1 || current.result.pagination.totalPages > 1) && <div className={`${styles.between} ${styles.resultCount}`}>
          <button type="button" className={styles.button} disabled={page === 1} onClick={() => setPage(page - 1)}>Previous page</button>
          <span>Page {page}</span>
          <button type="button" className={styles.button} disabled={page >= current.result.pagination.totalPages} onClick={() => setPage(page + 1)}>Next page</button>
        </div>}
      </>}
    </>
  );
}
