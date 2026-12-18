"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { ExternalLink, FileText, Plus, Search } from "lucide-react";
import QueryProvider from "@/providers/QueryProvider";
import { pyqLanguages, type PyqLanguage } from "@/lib/pyq-types";

const button =
  "rounded-xl border border-dark-200 bg-white px-4 py-2 text-sm font-bold text-dark-700 hover:bg-dark-50 disabled:opacity-50";
const primary =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-primary-600 px-4 py-2 text-sm font-bold text-white hover:bg-primary-700 disabled:opacity-50";
const inputClass =
  "mt-1 block w-full rounded-xl border border-dark-200 bg-white px-3 py-2 text-sm font-normal text-dark-900 focus:outline-primary-500";
const panel = "rounded-2xl border border-dark-200 bg-white p-5 shadow-sm";

type AdminPyq = {
  id: string;
  examId: string;
  title: string;
  year: number;
  language: PyqLanguage;
  description: string | null;
  pdfUrl: string;
  answerKeyUrl: string | null;
  sourceUrl: string | null;
  isPublished: boolean;
  createdAt: string;
  updatedAt: string;
};

type AdminPyqList = {
  data: AdminPyq[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
};

type ExamOption = {
  id: string;
  name: string;
};

async function pyqRequest<T>(path = "", options?: RequestInit): Promise<T> {
  const res = await fetch("/api/admin/pyqs" + path, {
    cache: "no-store",
    ...options,
  });
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  const json = text ? JSON.parse(text) : {};
  if (!res.ok) throw new Error(json.error || "PYQ request failed.");
  return json as T;
}

async function fetchExams(): Promise<ExamOption[]> {
  const res = await fetch("/api/exams", { cache: "no-store" });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || "Failed to load exams.");
  return json.data ?? [];
}

function optionalText(value: FormDataEntryValue | null): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function PyqForm({
  item,
  exams,
  busy,
  onSave,
  cancel,
}: {
  item?: AdminPyq;
  exams: ExamOption[];
  busy: boolean;
  onSave: (data: Record<string, unknown>) => void;
  cancel: () => void;
}) {
  const currentYear = new Date().getFullYear();
  const hasCurrentExam =
    !item || exams.some((exam) => exam.id === item.examId);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    onSave({
      examId: String(fields.get("examId") ?? "").trim(),
      title: String(fields.get("title") ?? "").trim(),
      year: Number(fields.get("year")),
      language: String(fields.get("language") ?? ""),
      pdfUrl: String(fields.get("pdfUrl") ?? "").trim(),
      answerKeyUrl: optionalText(fields.get("answerKeyUrl")),
      sourceUrl: optionalText(fields.get("sourceUrl")),
      description: optionalText(fields.get("description")),
      isPublished: fields.has("isPublished"),
    });
  }

  return (
    <form onSubmit={submit} className={panel}>
      <div className="mb-5 flex items-center justify-between">
        <h2 className="text-xl font-bold">
          {item ? "Edit PYQ" : "New PYQ"}
        </h2>
        <button
          type="button"
          disabled={busy}
          className={button}
          onClick={cancel}
        >
          Cancel
        </button>
      </div>

      <fieldset
        disabled={busy}
        className="grid gap-4 text-sm font-semibold sm:grid-cols-2"
      >
        <label>
          Exam
          <select
            className={inputClass}
            name="examId"
            required
            defaultValue={item?.examId ?? exams[0]?.id ?? ""}
          >
            {!exams.length && (
              <option value="" disabled>
                No exams available
              </option>
            )}
            {!hasCurrentExam && item && (
              <option value={item.examId}>{item.examId}</option>
            )}
            {exams.map((exam) => (
              <option key={exam.id} value={exam.id}>
                {exam.name}
              </option>
            ))}
          </select>
        </label>

        <label>
          Language
          <select
            className={inputClass}
            name="language"
            required
            defaultValue={item?.language ?? pyqLanguages[0]}
          >
            {pyqLanguages.map((lang) => (
              <option key={lang} value={lang}>
                {lang}
              </option>
            ))}
          </select>
        </label>

        <label className="sm:col-span-2">
          Title
          <input
            className={inputClass}
            name="title"
            required
            maxLength={200}
            placeholder="e.g. PSI Prelims 2024 Official Paper"
            defaultValue={item?.title ?? ""}
          />
        </label>

        <label>
          Year
          <input
            className={inputClass}
            name="year"
            type="number"
            required
            min={1900}
            max={currentYear}
            defaultValue={item?.year ?? currentYear}
          />
        </label>

        <label className="flex items-center gap-2 self-end pb-2">
          <input
            type="checkbox"
            name="isPublished"
            defaultChecked={item?.isPublished ?? false}
          />
          Published to students
        </label>

        <label className="sm:col-span-2">
          PDF URL (HTTPS required)
          <input
            className={inputClass}
            name="pdfUrl"
            type="url"
            required
            maxLength={2048}
            placeholder="https://..."
            defaultValue={item?.pdfUrl ?? ""}
          />
        </label>

        <label className="sm:col-span-2">
          Answer Key URL (optional, HTTPS)
          <input
            className={inputClass}
            name="answerKeyUrl"
            type="url"
            maxLength={2048}
            placeholder="https://..."
            defaultValue={item?.answerKeyUrl ?? ""}
          />
        </label>

        <label className="sm:col-span-2">
          Official Source URL (optional, HTTPS)
          <input
            className={inputClass}
            name="sourceUrl"
            type="url"
            maxLength={2048}
            placeholder="https://..."
            defaultValue={item?.sourceUrl ?? ""}
          />
        </label>

        <label className="sm:col-span-2">
          Description (optional)
          <textarea
            className={inputClass}
            name="description"
            rows={3}
            maxLength={2000}
            placeholder="Brief notes about shift, paper set, or syllabus coverage"
            defaultValue={item?.description ?? ""}
          />
        </label>

        <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
          <button
            type="button"
            disabled={busy}
            className={button}
            onClick={cancel}
          >
            Cancel
          </button>
          <button type="submit" className={primary} disabled={busy}>
            {busy ? "Saving…" : item ? "Update PYQ" : "Create PYQ"}
          </button>
        </div>
      </fieldset>
    </form>
  );
}

function PyqManager() {
  const [editor, setEditor] = useState<{ open: boolean; item?: AdminPyq }>({
    open: false,
  });
  const [search, setSearch] = useState("");
  const [examFilter, setExamFilter] = useState("");
  const [languageFilter, setLanguageFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [yearFilter, setYearFilter] = useState("");
  const [page, setPage] = useState(1);
  const [notice, setNotice] = useState("");

  const examsQuery = useQuery({
    queryKey: ["admin-pyq-exams"],
    queryFn: fetchExams,
  });

  const queryParams = new URLSearchParams({
    page: String(page),
    limit: "24",
  });
  if (search.trim()) queryParams.set("q", search.trim());
  if (examFilter) queryParams.set("examId", examFilter);
  if (languageFilter) queryParams.set("language", languageFilter);
  if (statusFilter) queryParams.set("status", statusFilter);
  if (/^\d{4}$/.test(yearFilter.trim())) {
    queryParams.set("year", yearFilter.trim());
  }

  const pyqsQuery = useQuery({
    queryKey: ["admin-pyqs", queryParams.toString()],
    queryFn: () => pyqRequest<AdminPyqList>("?" + queryParams.toString()),
    retry: false,
  });

  const saveMutation = useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id?: string;
      data?: Record<string, unknown>;
    }) =>
      pyqRequest<{ data: AdminPyq } | undefined>(
        id ? "/" + encodeURIComponent(id) : "",
        {
          method: !data ? "DELETE" : id ? "PATCH" : "POST",
          headers: data ? { "Content-Type": "application/json" } : undefined,
          body: data ? JSON.stringify(data) : undefined,
        }
      ),
    onSuccess: async (_, { id, data }) => {
      setEditor({ open: false });
      setNotice(
        !data
          ? "PYQ deleted."
          : id
            ? "PYQ updated successfully."
            : "PYQ created successfully."
      );
      await pyqsQuery.refetch();
    },
  });

  function openEditor(item?: AdminPyq) {
    saveMutation.reset();
    setNotice("");
    setEditor({ open: true, item });
  }

  function closeEditor() {
    saveMutation.reset();
    setEditor({ open: false });
  }

  const exams = examsQuery.data ?? [];
  const examNames = new Map(exams.map((exam) => [exam.id, exam.name]));
  const rows = pyqsQuery.data?.data ?? [];
  const pagination = pyqsQuery.data?.pagination;
  const busy = saveMutation.isPending;

  return (
    <main className="min-h-screen bg-dark-50 px-4 py-8 text-dark-900">
      <div className="mx-auto max-w-5xl space-y-5">
        <div className="flex flex-wrap items-center gap-4 text-sm font-bold">
          <Link className="text-primary-700" href="/admin/rewards">
            ← Admin console
          </Link>
          <Link className="text-dark-500 hover:text-dark-800" href="/admin/books">
            Books
          </Link>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-black">
              Previous-Year Question Papers (PYQs)
            </h1>
            {pagination && (
              <p className="mt-1 text-sm text-dark-500">
                {pagination.total} total paper
                {pagination.total === 1 ? "" : "s"} ·{" "}
                {rows.filter((r) => r.isPublished).length} published on this
                page
              </p>
            )}
          </div>
          {!editor.open && pyqsQuery.isSuccess && (
            <button
              type="button"
              className={primary}
              disabled={busy}
              onClick={() => openEditor()}
            >
              <Plus size={16} />
              New PYQ
            </button>
          )}
        </div>

        {notice && (
          <p role="status" className="text-sm font-semibold text-emerald-700">
            {notice}
          </p>
        )}

        {saveMutation.error && (
          <p className="text-sm font-semibold text-red-700" role="alert">
            {saveMutation.error.message}
          </p>
        )}

        {pyqsQuery.isPending ? (
          <p>Loading PYQs…</p>
        ) : pyqsQuery.isError ? (
          <div className={panel}>
            <p role="alert" className="mb-3 text-red-700">
              {pyqsQuery.error.message}
            </p>
            <Link
              className="mr-4 font-bold text-primary-700"
              href="/admin/rewards"
            >
              Admin sign in
            </Link>
            <button
              type="button"
              className={button}
              onClick={() => pyqsQuery.refetch()}
            >
              Retry
            </button>
          </div>
        ) : editor.open ? (
          <PyqForm
            item={editor.item}
            exams={exams}
            busy={busy}
            onSave={(data) =>
              saveMutation.mutate({ id: editor.item?.id, data })
            }
            cancel={closeEditor}
          />
        ) : (
          <section className={panel}>
            <div className="grid gap-3 border-b border-dark-100 pb-4 sm:grid-cols-2 lg:grid-cols-5">
              <label className="flex items-center gap-2 rounded-xl border border-dark-200 px-3 py-2 lg:col-span-2">
                <Search size={16} className="text-dark-400 shrink-0" />
                <input
                  type="search"
                  aria-label="Search PYQs"
                  className="w-full text-sm focus:outline-none"
                  placeholder="Search title or description"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                />
              </label>

              <select
                aria-label="Filter by exam"
                className="rounded-xl border border-dark-200 bg-white px-3 py-2 text-sm"
                value={examFilter}
                onChange={(e) => {
                  setExamFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">All exams</option>
                {exams.map((exam) => (
                  <option key={exam.id} value={exam.id}>
                    {exam.name}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by language"
                className="rounded-xl border border-dark-200 bg-white px-3 py-2 text-sm"
                value={languageFilter}
                onChange={(e) => {
                  setLanguageFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">All languages</option>
                {pyqLanguages.map((lang) => (
                  <option key={lang} value={lang}>
                    {lang}
                  </option>
                ))}
              </select>

              <div className="flex gap-2">
                <select
                  aria-label="Filter by status"
                  className="w-full rounded-xl border border-dark-200 bg-white px-3 py-2 text-sm"
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="">All status</option>
                  <option value="published">Published</option>
                  <option value="draft">Draft</option>
                </select>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  aria-label="Filter by year"
                  placeholder="Year"
                  className="w-20 rounded-xl border border-dark-200 bg-white px-2.5 py-2 text-sm"
                  value={yearFilter}
                  onChange={(e) => {
                    setYearFilter(e.target.value);
                    setPage(1);
                  }}
                />
              </div>
            </div>

            {!rows.length ? (
              <p className="py-10 text-center text-sm text-dark-500">
                No previous-year papers match your filters. Click &ldquo;New
                PYQ&rdquo; above to add one.
              </p>
            ) : (
              <div>
                {rows.map((row) => (
                  <article
                    key={row.id}
                    className="flex flex-wrap items-center gap-4 border-b border-dark-100 py-4 last:border-0"
                  >
                    <FileText className="shrink-0 text-primary-600" />
                    <div className="min-w-0 flex-1 break-words">
                      <h2 className="font-bold">{row.title}</h2>
                      <p className="text-sm text-dark-500">
                        {examNames.get(row.examId) ?? row.examId} · {row.year}{" "}
                        · {row.language}
                      </p>
                      {row.description && (
                        <p className="mt-1 line-clamp-2 text-xs text-dark-500">
                          {row.description}
                        </p>
                      )}
                      <div className="mt-1.5 flex flex-wrap gap-3 text-xs font-semibold text-primary-700">
                        <a
                          href={row.pdfUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 hover:underline"
                        >
                          PDF <ExternalLink size={12} />
                        </a>
                        {row.answerKeyUrl && (
                          <a
                            href={row.answerKeyUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 hover:underline"
                          >
                            Answer Key <ExternalLink size={12} />
                          </a>
                        )}
                        {row.sourceUrl && (
                          <a
                            href={row.sourceUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 hover:underline"
                          >
                            Source <ExternalLink size={12} />
                          </a>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setNotice("");
                        saveMutation.mutate({
                          id: row.id,
                          data: { isPublished: !row.isPublished },
                        });
                      }}
                      className={
                        row.isPublished
                          ? "rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700 hover:bg-emerald-100"
                          : "rounded-full bg-dark-100 px-3 py-1 text-xs font-bold text-dark-600 hover:bg-dark-200"
                      }
                    >
                      {row.isPublished ? "Published" : "Draft"}
                    </button>

                    <div className="flex gap-2">
                      <button
                        type="button"
                        className={button}
                        disabled={busy}
                        onClick={() => openEditor(row)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className={button + " text-red-700"}
                        disabled={busy}
                        onClick={() => {
                          if (
                            window.confirm(
                              "Permanently delete “" + row.title + "”?"
                            )
                          ) {
                            setNotice("");
                            saveMutation.mutate({ id: row.id });
                          }
                        }}
                      >
                        Delete
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}

            {pagination && pagination.totalPages > 1 && (
              <div className="mt-4 flex items-center justify-between border-t border-dark-100 pt-4 text-sm">
                <span className="text-dark-500">
                  Page {pagination.page} of {pagination.totalPages}
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    className={button}
                    disabled={page <= 1 || busy}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    className={button}
                    disabled={page >= pagination.totalPages || busy}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </section>
        )}
      </div>
    </main>
  );
}

export default function AdminPyqsPage() {
  return (
    <QueryProvider>
      <PyqManager />
    </QueryProvider>
  );
}
