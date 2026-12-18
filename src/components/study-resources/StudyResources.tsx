"use client";

import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, Check, ChevronRight, ClipboardList, LibraryBig, RefreshCw, Search, ShoppingBag } from "lucide-react";
import { createCatalog, memberIds, type Book, type Resource } from "@/data/study-resources";
import ResourceCard from "./ResourceCards";
import ResourceDialog, { Notice, type DialogView } from "./ResourceDialog";
import { CatalogContext, useCatalog, updateLibrary, useDemoLibrary } from "./demo-library";
import styles from "./study-resources.module.css";

type View = "all" | "bundles" | "saved";
type Filters = { query: string; access: string; language: string; format: string; subject: string; exam: string; sort: string };
type FilterKey = Exclude<keyof Filters, "query">;
type FilterOption = [FilterKey, string, string[]];
const defaults: Filters = { query: "", access: "", language: "", format: "", subject: "", exam: "", sort: "" };
const filtersFor = (books: Book[]): FilterOption[] => [
  ["format", "Format", ["PDF", "Ebook", "Physical"]],
  ["access", "Access", ["Free", "Paid"]],
  ["language", "Language", ["Gujarati", "English"]],
  ["subject", "Subject", Array.from(new Set(books.map(book => book.subject))).sort()],
  ["exam", "Exam", Array.from(new Set(books.flatMap(book => book.exams.split(" · ")))).sort()],
  ["sort", "Sort", ["Price low to high", "Price high to low", "Title A–Z"]],
];
const tabs: [View, string][] = [["all", "All books"], ["bundles", "Bundles"], ["saved", "Saved"]];

function filterResources(items: Resource[], filters: Filters, resourceItems: (ids: string[]) => Book[]) {
  const query = filters.query.trim().toLowerCase();
  const matches = items.filter(item => {
    const members = item.kind === "bundle" ? resourceItems(item.items) : [item];
    const text = [item.title, item.description, ...members.flatMap(member => [
      member.title, member.language, member.gujaratiTitle, member.subject, member.exams,
    ])].join(" ").toLowerCase();

    return text.includes(query)
      && (!filters.access || (filters.access === "Free" ? item.price === 0 : item.price > 0))
      && members.some(member =>
        (!filters.format || member.format === filters.format)
        && (!filters.language || member.language === filters.language)
        && (!filters.subject || member.subject === filters.subject)
        && (!filters.exam || member.exams.split(" · ").includes(filters.exam)),
      );
  });
  if (filters.sort === "Price low to high") matches.sort((a, b) => a.price - b.price);
  if (filters.sort === "Price high to low") matches.sort((a, b) => b.price - a.price);
  if (filters.sort === "Title A–Z") matches.sort((a, b) => a.title.localeCompare(b.title));
  return matches;
}

function SearchInput({ query, onChange, label, placeholder }: {
  query: string; onChange: (query: string) => void; label: string; placeholder: string;
}) {
  return <label className={styles.search}><Search size={17} aria-hidden="true" />
    <input type="search" aria-label={label} placeholder={placeholder} value={query} onChange={event => onChange(event.target.value)} />
  </label>;
}

function Hero({ showFree }: { showFree: () => void }) {
  return <section className={styles.hero}>
    <div>
      <p className={styles.eyebrow}>Books &amp; PDFs</p>
      <h1>Find your next study resource.</h1>
      <p className={styles.heroDescription}>Free notes, digital guides and physical books. Choose what fits your exam, language and budget.</p>
      <button type="button" className={styles.button} onClick={showFree}>Explore free resources <ArrowRight size={16} /></button>
    </div>
    <div className={styles.heroArt} aria-hidden="true">
      <span className={styles.artBackdrop} />
      <span className={styles.artPaper}><BookOpen /></span>
      <span className={styles.artCheck}><Check /></span>
    </div>
  </section>;
}

function CatalogStatus({ state, retry }: { state: "loading" | "empty" | "error" | "login"; retry: () => void }) {
  const [heading, detail] = {
    loading: ["Loading your study resources", "Fetching the latest books and PDFs…"],
    empty: ["No books published yet", "New books and PDFs will appear here as soon as they’re published."],
    error: ["We couldn’t load the books", "Try again in a moment, or explore other study resources in the meantime."],
    login: ["Your session has expired", "Sign in again to view the book catalog."],
  }[state];
  return <div className={styles.shell}>
    <nav className={styles.breadcrumb} aria-label="Breadcrumb">
      <Link href="/dashboard">Dashboard</Link><ChevronRight size={14} />Books &amp; PDFs
    </nav>
    <section className={styles.catalogStatus} role={state === "error" ? "alert" : "status"}>
      <span className={styles.statusIcon}><BookOpen size={34} aria-hidden="true" /></span>
      <h1>{heading}</h1>
      <p>{detail}</p>
      {state === "loading" ? <div className={styles.loadingLine} /> :
        <div className={styles.statusActions}>
          {state === "login" ? <Link className={styles.primary} href="/login">Sign in</Link> :
            <button className={styles.primary} onClick={retry}><RefreshCw size={16} />{state === "empty" ? "Refresh" : "Try again"}</button>}
          <Link href="/dashboard/pyqs" className={styles.button}><ClipboardList size={16} />Browse PYQs</Link>
          <Link href="/dashboard/lessons" className={styles.button}>Interactive lessons <ArrowRight size={16} /></Link>
        </div>}
    </section>
  </div>;
}

export default function StudyResources() {
  const query = useQuery({
    queryKey: ["study-resources"],
    queryFn: async ({ signal }): Promise<Resource[]> => {
      const res = await fetch("/api/books", { signal, cache: "no-store" });
      if (res.status === 401) throw new Error("login");
      if (!res.ok) throw new Error("unavailable");
      const json = await res.json();
      if (!Array.isArray(json.data)) throw new Error("invalid");
      return json.data;
    },
    staleTime: 0,
    retry: false,
  });
  const catalog = useMemo(() => createCatalog(query.data ?? []), [query.data]);
  if (!query.data?.length || query.isError) {
    const state = query.isFetching ? "loading" : query.error?.message === "login" ? "login" : query.isError ? "error" : "empty";
    return <CatalogStatus state={state} retry={() => void query.refetch()} />;
  }
  return <CatalogContext.Provider value={catalog}><Catalog key={query.dataUpdatedAt} /></CatalogContext.Provider>;
}

function Catalog() {
  const { books, bundles, getResource, resourceItems } = useCatalog();
  const bookFilters = filtersFor(books);
  const library = useDemoLibrary();
  const [filters, setFilters] = useState(defaults);
  const [view, setView] = useState<View>("all");
  const [dialog, setDialog] = useState<DialogView | null>(null);
  const [message, setMessage] = useState("");

  const candidates: Resource[] = view === "bundles" ? bundles : books;
  const results = filterResources(view === "saved" ? candidates.filter(item => library.saved.includes(item.id)) : candidates, filters, resourceItems);

  function changeFilter<Key extends keyof Filters>(key: Key, value: Filters[Key]) {
    setFilters(current => ({ ...current, [key]: value }));
  }

  function showFree() {
    setView("all");
    setFilters({ ...defaults, access: "Free" });
    document.getElementById("resource-catalog")?.scrollIntoView({ block: "start" });
  }

  function open(view: DialogView) {
    setMessage("");
    setDialog(view);
  }

  function close() {
    setMessage("");
    setDialog(null);
  }

  function toggleSave(id: string) {
    updateLibrary(current => ({
      ...current,
      saved: current.saved.includes(id) ? current.saved.filter(saved => saved !== id) : [...current.saved, id],
    }));
    void fetch("/api/bookmarks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ itemType: "BOOK", itemId: id }),
    }).catch(() => {});
  }

  function actionLabel(item: Resource) {
    if (memberIds(item).every(id => library.owned.includes(id))) return "Open resource";
    if (library.cart.includes(item.id)) return "View cart";
    if (item.kind === "bundle") return "Add bundle";
    return item.price ? "Add to cart" : "Get free";
  }

  function activate(item: Resource) {
    const members = memberIds(item);
    if (members.every(id => library.owned.includes(id))) {
      open(item.kind === "bundle" ? { kind: "library" } : { kind: "sample", item });
      return;
    }
    if (!item.price && item.kind !== "bundle") {
      updateLibrary(current => ({ ...current, owned: Array.from(new Set([...current.owned, item.id])) }));
      open({ kind: "sample", item });
      return;
    }

    let status = "";
    updateLibrary(current => {
      if (current.cart.includes(item.id)) return current;
      const paidMembers = resourceItems(members).filter(resource => resource.price > 0).map(resource => resource.id);
      if (paidMembers.some(id => current.owned.includes(id))) {
        status = "Your library already contains part of this bundle. You can add the remaining items individually.";
        return current;
      }
      const overlaps = current.cart.filter(id => {
        const entry = getResource(id);
        return entry && memberIds(entry).some(member => paidMembers.includes(member));
      });
      if (overlaps.length && (item.kind !== "bundle" || overlaps.some(id => getResource(id)?.kind === "bundle"))) {
        status = "Your cart already contains this resource in a bundle.";
        return current;
      }
      return { ...current, cart: [...current.cart.filter(id => !overlaps.includes(id)), item.id] };
    });
    if (status) setMessage(status);
    else open({ kind: "cart" });
  }

  return (
    <div className={styles.shell}>
      <div className={styles.pageTools}>
        <nav className={styles.breadcrumb} aria-label="Breadcrumb">
          <Link href="/dashboard">Dashboard</Link>
          <ChevronRight size={14} aria-hidden="true" />
          <span aria-current="page">Books &amp; PDFs</span>
        </nav>
        <nav className={styles.resourceNav} aria-label="Study resources">
          <Link href="/dashboard/pyqs"><ClipboardList size={17} aria-hidden="true" /> PYQs</Link>
          <Link href="/dashboard/books" aria-current="page"><BookOpen size={17} aria-hidden="true" /> Books &amp; PDFs</Link>
          <button type="button" onClick={() => open({ kind: "library" })}><LibraryBig size={17} aria-hidden="true" /> My library</button>
          <button type="button" onClick={() => open({ kind: "cart" })}><ShoppingBag size={17} aria-hidden="true" /> Study cart <span className={styles.tag}>{library.cart.length}</span></button>
        </nav>
      </div>
      <Hero showFree={showFree} />
      <div className={styles.benefits}>
        {["Preview before purchase", "Individual & bundle options", "Gujarati & English"].map(text => <span key={text}><Check size={16} aria-hidden="true" />{text}</span>)}
      </div>
      <Notice>Checkout is a simulation. No payments or deliveries are made.</Notice>
      <section id="resource-catalog" className={styles.catalog} aria-labelledby="catalog-heading">
        <div className={styles.sectionHeading}>
          <h2 id="catalog-heading">Explore resources</h2>
          <div className={styles.switch} role="group" aria-label="Catalog view">
            {tabs.map(([id, label]) => <button key={id} type="button" aria-pressed={view === id} onClick={() => setView(id)}>{label}</button>)}
          </div>
        </div>
        <div className={styles.filters}>
          <div className={styles.filterTop}>
            <SearchInput query={filters.query} onChange={query => changeFilter("query", query)}
              label="Search books" placeholder="Search title, subject or exam" />
            <button type="button" className={styles.button} onClick={() => setFilters(defaults)}>Reset filters</button>
          </div>
          <div className={styles.filterGrid}>
            {bookFilters.map(([key, label, options]) => <label key={key} className={styles.select}>{label}
              <select value={filters[key]} onChange={event => changeFilter(key, event.target.value)}>
                <option value="">{key === "sort" ? "Featured" : "All"}</option>
                {options.map(option => <option key={option}>{option}</option>)}
              </select>
            </label>)}
          </div>
        </div>
        <p className={styles.resultCount} aria-live="polite">{results.length} {results.length === 1 ? "result" : "results"}</p>
        {!dialog && message && <div role="status"><Notice>{message}</Notice></div>}
        {results.length ? <div className={styles.grid}>
          {results.map(item => <ResourceCard key={item.id} item={item} saved={library.saved.includes(item.id)}
            onSave={() => toggleSave(item.id)} onDetails={() => open({ kind: "details", item })} onAction={() => activate(item)} actionLabel={actionLabel(item)} />)}
        </div> : <p className={styles.empty}>{!books.length ? "No books have been published yet." : view === "saved" && !candidates.some(item => library.saved.includes(item.id))
          ? "Save a resource to find it here." : "No resources match your filters."}</p>}
      </section>
      {dialog && <ResourceDialog view={dialog} open={open} close={close} activate={activate} actionLabel={actionLabel} toggleSave={toggleSave} message={message} />}
    </div>
  );
}
