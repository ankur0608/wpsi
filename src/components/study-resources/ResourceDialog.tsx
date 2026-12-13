"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, ArrowRight, Info, Printer, X } from "lucide-react";
import { gujaratiFacts, resourceItems, sampleFacts, type Book, type Resource } from "@/data/study-resources";
import { BookMedia, Price, money } from "./ResourceCards";
import { cartSummary, updateLibrary, useDemoLibrary } from "./demo-library";
import styles from "./study-resources.module.css";

export type DialogView =
  | { kind: "details"; item: Resource }
  | { kind: "sample"; item: Book }
  | { kind: "cart" | "checkout" | "library" };

export function Notice({ children }: { children: React.ReactNode }) {
  return <div className={styles.notice}><Info size={17} aria-hidden="true" /><p>{children}</p></div>;
}

function Sample({ item }: { item: Book }) {
  const translation = item.language === "Gujarati" ? gujaratiFacts[item.subject] : undefined;
  return (
    <article className={styles.sample}>
      <p className={styles.eyebrow}>Free sample</p>
      <h3>{item.title}</h3>
      <h4>Quick revision</h4>
      <ul>{sampleFacts[item.subject]?.map(fact => <li key={fact}>{fact}</li>)}</ul>
      {translation && <div lang="gu">
        <h4>ગુજરાતી નોંધ</h4>
        <ul>{translation.map(fact => <li key={fact}>{fact}</li>)}</ul>
      </div>}
      <h4>Active recall</h4>
      <p>Close the notes and explain one key fact in your own words.</p>
    </article>
  );
}

function Checkout({ back, finish }: { back: () => void; finish: () => void }) {
  const library = useDemoLibrary();
  const cart = cartSummary(library.cart);
  const [confirmed, setConfirmed] = useState(false);

  function placeOrder() {
    if (!confirmed) return;
    updateLibrary(current => {
      const order = cartSummary(current.cart);
      if (!order.items.length) return current;
      return {
        ...current,
        cart: [],
        owned: Array.from(new Set([...current.owned, ...order.members])),
        orders: [{
          id: `DEMO-${Date.now().toString(36).toUpperCase()}`,
          items: order.members,
          total: order.total,
          physical: order.physical,
          date: new Date().toISOString(),
        }, ...current.orders],
      };
    });
    finish();
  }

  return (
    <div className={styles.dialogBody}>
      <p><strong>{cart.items.length} items · {money(cart.total)}</strong></p>
      <p>Digital samples will appear in My library. Physical items appear as simulated orders.</p>
      <Notice>Demo checkout. No payment, shipping address, or card details are collected.</Notice>
      <label className={styles.checkLabel}><input type="checkbox" checked={confirmed} onChange={event => setConfirmed(event.target.checked)} /> I understand this order is a simulation.</label>
      <div className={styles.between}>
        <button type="button" className={styles.button} onClick={back}><ArrowLeft size={16} /> Cart</button>
        <button type="button" className={styles.primary} disabled={!confirmed || !cart.items.length} onClick={placeOrder}>Confirm demo order</button>
      </div>
    </div>
  );
}

function Library({ open, toggleSave }: { open: (view: DialogView) => void; toggleSave: (id: string) => void }) {
  const library = useDemoLibrary();
  const owned = resourceItems(library.owned);
  const saved = resourceItems(library.saved);
  return (
    <div className={styles.dialogBody}>
      <Notice>Your saved resources and demo orders are stored in this browser.</Notice>
      <h3>Acquired samples</h3>
      {owned.length ? owned.map(item => <div className={styles.listItem} key={item.id}>
        <div><strong>{item.title}</strong><p className={styles.muted}>{item.language} · {item.format}</p></div>
        <div className={styles.inlineActions}>
          <button type="button" className={styles.button} onClick={() => open({ kind: "sample", item })}>Read sample</button>
        </div>
      </div>) : <p className={styles.muted}>Get a free sample to start your library.</p>}
      <h3>Saved for later</h3>
      {saved.length ? saved.map(item => <div className={styles.listItem} key={item.id}>
        <strong>{item.title}</strong>
        <div className={styles.inlineActions}>
          <button type="button" className={styles.button} onClick={() => open({ kind: "details", item })}>Details</button>
          <button type="button" className={styles.button} onClick={() => toggleSave(item.id)}>Unsave</button>
        </div>
      </div>) : <p className={styles.muted}>Save a book to find it here.</p>}
      <h3>Order history</h3>
      {library.orders.length ? library.orders.map(order => <div className={styles.listItem} key={order.id}>
        <div><strong>{order.id}</strong><p className={styles.muted}>{new Date(order.date).toLocaleDateString("en-IN")} · {order.items.length} resources · {money(order.total)}</p></div>
        <span className={styles.tag}>{order.physical ? "Simulated physical order" : "Demo completed"}</span>
      </div>) : <p className={styles.muted}>No demo orders yet.</p>}
    </div>
  );
}

export default function ResourceDialog({ view, open, close, activate, actionLabel, toggleSave, message }: {
  view: DialogView;
  open: (view: DialogView) => void;
  close: () => void;
  activate: (item: Resource) => void;
  actionLabel: (item: Resource) => string;
  toggleSave: (id: string) => void;
  message: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const library = useDemoLibrary();
  const cart = cartSummary(library.cart);

  useEffect(() => {
    const element = dialog.current!;
    const trigger = document.activeElement;
    element.showModal();
    return () => {
      element.close();
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus();
    };
  }, []);

  useEffect(() => {
    if (dialog.current) dialog.current.scrollTop = 0;
    heading.current?.focus();
  }, [view]);

  const title = view.kind === "details" ? view.item.title
    : view.kind === "sample" ? "Free sample preview"
    : view.kind === "cart" ? "Your study cart"
    : view.kind === "checkout" ? "Review your demo order" : "My study library";

  return createPortal(
    <dialog ref={dialog} className={`${styles.dialog} ${view.kind === "sample" ? styles.printDialog : ""}`} aria-labelledby="resource-dialog-title"
      onCancel={event => { event.preventDefault(); close(); }}>
      <header className={styles.dialogHeader}>
        <h2 id="resource-dialog-title" tabIndex={-1} ref={heading}>{title}</h2>
        <button type="button" className={styles.iconButton} onClick={close} aria-label="Close dialog"><X size={20} /></button>
      </header>
      {view.kind === "details" && <div className={styles.dialogBody}>
        {view.item.kind === "bundle" ? <>
          <p>{view.item.description}</p>
          <h3>Included resources</h3>
          {resourceItems(view.item.items).map(item => <div className={styles.listItem} key={item.id}>
            <div><strong>{item.title}</strong><p className={styles.muted}>{item.format} · {item.language}{library.owned.includes(item.id) ? " · In your library" : ""}</p></div>
            <span>{item.price ? money(item.price) : "Free"}</span>
          </div>)}
        </> : <div className={styles.detailGrid}>
          <BookMedia key={view.item.id} item={view.item} />
          <div className={styles.detailCopy}>
            <div className={styles.meta}><span className={styles.tag}>{view.item.language}</span><span className={styles.tag}>{view.item.format}</span><span className={styles.tag}>Demo</span></div>
            <p>{view.item.description}</p>
            <p lang="gu">{view.item.gujaratiTitle}</p>
            <p className={styles.muted}>{view.item.pages} planned pages · {view.item.exams}</p>
            <button type="button" className={styles.button} onClick={() => {
              if (view.item.kind !== "bundle") open({ kind: "sample", item: view.item });
            }}>Read free sample <ArrowRight size={16} /></button>
          </div>
        </div>}
        {message && <div role="status"><Notice>{message}</Notice></div>}
        <div className={styles.between}><Price item={view.item} /><button type="button" className={styles.primary} onClick={() => activate(view.item)}>{actionLabel(view.item)}</button></div>
      </div>}
      {view.kind === "sample" && <div className={styles.dialogBody}>
        <Sample item={view.item} />
        <div className={`${styles.between} ${styles.sampleActions}`}>
          <button type="button" className={styles.button} onClick={() => window.print()}><Printer size={16} /> Print / Save PDF</button>
        </div>
      </div>}
      {view.kind === "cart" && <div className={styles.dialogBody}>
        {cart.items.length ? <>
          {cart.items.map(item => <div className={styles.listItem} key={item.id}>
            <div><strong>{item.title}</strong><p className={styles.muted}>{item.kind === "bundle" ? `${item.items.length} resources` : item.format}</p></div>
            <div className={styles.inlineActions}><strong>{money(item.price)}</strong>
              <button type="button" className={styles.button} onClick={() => updateLibrary(current => ({ ...current, cart: current.cart.filter(id => id !== item.id) }))}>Remove</button>
            </div>
          </div>)}
          <div className={styles.between}><span>Subtotal</span><strong>{money(cart.subtotal)}</strong></div>
          <div className={styles.between}><span>Demo delivery</span><strong>{cart.delivery ? money(cart.delivery) : "Free"}</strong></div>
          <div className={styles.between}><strong>Total</strong><strong>{money(cart.total)}</strong></div>
          <Notice>Prices and delivery fees are illustrative.</Notice>
          <button type="button" className={styles.primary} onClick={() => open({ kind: "checkout" })}>Continue to demo checkout <ArrowRight size={16} /></button>
        </> : <p>Your cart is empty.</p>}
      </div>}
      {view.kind === "checkout" && <Checkout back={() => open({ kind: "cart" })} finish={() => open({ kind: "library" })} />}
      {view.kind === "library" && <Library open={open} toggleSave={toggleSave} />}
    </dialog>,
    document.body,
  );
}
