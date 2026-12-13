"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { BookOpen, Layers, Plus, Search } from "lucide-react";
import QueryProvider from "@/providers/QueryProvider";
import { coverIcons, formats, languages, type Resource, type Book } from "@/data/study-resources";

const button = "rounded-xl border border-dark-200 bg-white px-4 py-2 text-sm font-bold text-dark-700 hover:bg-dark-50 disabled:opacity-50";
const primary = "inline-flex items-center justify-center gap-2 rounded-xl bg-primary-600 px-4 py-2 text-sm font-bold text-white hover:bg-primary-700 disabled:opacity-50";
const input = "mt-1 block w-full rounded-xl border border-dark-200 bg-white px-3 py-2 text-sm font-normal text-dark-900 focus:outline-primary-500";
const panel = "rounded-2xl border border-dark-200 bg-white p-5 shadow-sm";

async function request<T>(path = "", options?: RequestInit): Promise<T> {
  const res = await fetch("/api/admin/books" + path, { cache: "no-store", ...options });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || "Catalog request failed.");
  return json.data;
}

type Editor = { kind: Resource["kind"]; item?: Resource };

function ResourceForm({ editor, books, busy, onSave, cancel }: {
  editor: Editor; books: Book[]; busy: boolean;
  onSave: (data: Record<string, unknown>) => void; cancel: () => void;
}) {
  const { item, kind } = editor;
  const book = item?.kind === "book" ? item : undefined;
  const selected = item?.kind === "bundle" ? item.items : [];
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const data = {
      ...Object.fromEntries(fields), kind, price: Number(fields.get("price")),
      isPublished: fields.has("isPublished"),
    };
    onSave(kind === "bundle" ? { ...data, items: fields.getAll("items") } : {
      ...data, pages: Number(fields.get("pages")), listPrice: Number(fields.get("listPrice") || data.price),
    });
  }
  return <form onSubmit={submit} className={panel}>
    <div className="mb-5 flex items-center justify-between">
      <h2 className="text-xl font-bold">{item ? "Edit" : "New"} {kind}</h2>
      <button type="button" disabled={busy} className={button} onClick={cancel}>Cancel</button>
    </div>
    <fieldset disabled={busy} className="grid gap-4 text-sm font-semibold sm:grid-cols-2">
      <label className="sm:col-span-2">Title<input className={input} name="title" required maxLength={160} defaultValue={item?.title} /></label>
      <label className="sm:col-span-2">Description<textarea className={input} name="description" required maxLength={3000} defaultValue={item?.description} /></label>
      <label>Price in ₹ (0 for free)<input className={input} name="price" type="number" required min={0} max={1000000} defaultValue={item?.price ?? 0} /></label>
      {kind === "book" ? <>
        <label>List price in ₹<input className={input} name="listPrice" type="number" min={0} placeholder="Same as price" defaultValue={book?.listPrice} /></label>
        <label>Gujarati title (optional)<input className={input} name="gujaratiTitle" maxLength={160} defaultValue={book?.gujaratiTitle} /></label>
        <label>Subject<input className={input} name="subject" required maxLength={160} defaultValue={book?.subject} /></label>
        <label>Exams (comma separated)<input className={input} name="exams" required maxLength={400} defaultValue={book?.exams.replaceAll(" · ", ", ")} /></label>
        <label>Pages<input className={input} name="pages" type="number" required min={1} max={1000000} defaultValue={book?.pages} /></label>
        <label>Language<select className={input} name="language" defaultValue={book?.language}>{languages.map(x => <option key={x}>{x}</option>)}</select></label>
        <label>Format<select className={input} name="format" defaultValue={book?.format}>{formats.map(x => <option key={x}>{x}</option>)}</select></label>
        <label>Cover icon<select className={input} name="icon" defaultValue={book?.icon}>{coverIcons.map(x => <option key={x}>{x}</option>)}</select></label>
        <label>Cover color<input className={input + " h-10"} name="color" type="color" defaultValue={book?.color ?? "#294ab0"} /></label>
        <label className="sm:col-span-2">Free preview text<textarea className={input} name="preview" rows={5} required maxLength={20000} defaultValue={book?.preview} /></label>
        <label className="sm:col-span-2">Public preview link (optional)
          <input className={input} name="previewUrl" type="url" placeholder="https://" defaultValue={book?.previewUrl} />
          <small>Visible to all signed-in students. Only link files intended for free viewing.</small>
        </label>
      </> : <fieldset className="sm:col-span-2">
        <legend>Include at least two books. Publish each book before publishing the bundle.</legend>
        <div className="mt-2 max-h-72 overflow-auto rounded-xl border border-dark-200 p-3">
          {books.map(b => <label key={b.id} className="flex items-center gap-3 py-2">
            <input type="checkbox" name="items" value={b.id} defaultChecked={selected.includes(b.id)} />
            {b.title} · ₹{b.price} {b.isPublished ? "" : "(Draft)"}
          </label>)}
        </div>
      </fieldset>}
      <label className="flex items-center gap-2"><input type="checkbox" name="isPublished" defaultChecked={item?.isPublished} />Published to students</label>
      <button className={primary}>{busy ? "Saving…" : "Save " + kind}</button>
    </fieldset>
  </form>;
}

function Manager() {
  const [editor, setEditor] = useState<Editor | null>(null);
  const [search, setSearch] = useState("");
  const [notice, setNotice] = useState("");
  const query = useQuery({ queryKey: ["admin-books"], queryFn: () => request<Resource[]>(), retry: false });
  const mutation = useMutation({
    mutationFn: ({ id, data }: { id?: string; data?: Record<string, unknown> }) =>
      request(id ? "/" + encodeURIComponent(id) : "", {
        method: !data ? "DELETE" : id ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify(data),
      }),
    onSuccess: async (_, { data }) => {
      setEditor(null);
      setNotice(data ? "Saved successfully." : "Resource deleted.");
      await query.refetch();
    },
  });
  function edit(next: Editor | null) {
    mutation.reset();
    setNotice("");
    setEditor(next);
  }
  const rows = query.data ?? [];
  const books = rows.filter(row => row.kind === "book");
  const filtered = rows.filter(row => row.title.toLowerCase().includes(search.toLowerCase().trim()));
  const busy = mutation.isPending;
  return <main className="min-h-screen bg-dark-50 px-4 py-8 text-dark-900">
    <div className="mx-auto max-w-4xl space-y-5">
      <Link className="text-sm font-bold text-primary-700" href="/admin/rewards">← Admin console</Link>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div><h1 className="text-3xl font-black">Books &amp; study resources</h1>
          {query.data && <p className="mt-1 text-sm text-dark-500">{books.length} books · {rows.length - books.length} bundles · {rows.filter(row => row.isPublished).length} published</p>}
        </div>
        {!editor && query.isSuccess && <div className="flex gap-2">
          <button className={button} disabled={busy || books.length < 2} onClick={() => edit({ kind: "bundle" })}>New bundle</button>
          <button className={primary} disabled={busy} onClick={() => edit({ kind: "book" })}><Plus size={16} />New book</button>
        </div>}
      </div>
      {notice && <p role="status" className="text-emerald-700">{notice}</p>}
      {query.isPending ? <p>Loading catalog…</p> : query.isError ? <div className={panel}>
        <p role="alert">{query.error.message}</p>
        <Link className="mr-4 text-primary-700" href="/admin/rewards">Admin sign in</Link>
        <button className={button} onClick={() => query.refetch()}>Retry</button>
      </div> : editor ? <ResourceForm editor={editor} books={books} busy={busy} onSave={data => mutation.mutate({ id: editor.item?.id, data })} cancel={() => edit(null)} />
      : <section className={panel}>
        <label className="flex items-center gap-3 border-b border-dark-100 pb-4"><Search size={18} />
          <input type="search" aria-label="Search by title" className="w-full p-1" placeholder="Search by title" value={search} onChange={e => setSearch(e.target.value)} /></label>
        {books.length < 2 && <p className="py-4 text-sm text-dark-500">Add two books to create a bundle.</p>}
        {!filtered.length && <p className="py-8 text-center">{rows.length ? "No matching titles." : "Your catalog is empty. Add your first book above."}</p>}
        {filtered.map(row => <article key={row.id} className="flex flex-wrap items-center gap-4 border-b border-dark-100 py-4 last:border-0">
          {row.kind === "book" ? <BookOpen color={row.color} /> : <Layers />}
          <div className="min-w-0 flex-1 break-words"><h2 className="font-bold">{row.title}</h2>
            <p className="text-sm text-dark-500">{row.kind === "book" ? row.format + " · " + row.language : row.items.length + " books"} · ₹{row.price}</p>
          </div>
          <span className={row.isPublished ? "text-sm text-emerald-700" : "text-sm text-dark-500"}>{row.isPublished ? "Published" : "Draft"}</span>
          <div className="flex gap-2"><button className={button} disabled={busy} onClick={() => edit({ kind: row.kind, item: row })}>Edit</button>
          <button className={button + " text-red-700"} disabled={busy} onClick={() => {
            if (window.confirm("Permanently delete “" + row.title + "”?")) {
              setNotice("");
              mutation.mutate({ id: row.id });
            }
          }}>Delete</button></div>
        </article>)}
      </section>}
      {mutation.error && <p className="text-red-700" role="alert">{mutation.error.message}</p>}
    </div>
  </main>;
}

export default function AdminBooks() {
  return <QueryProvider><Manager /></QueryProvider>;
}
