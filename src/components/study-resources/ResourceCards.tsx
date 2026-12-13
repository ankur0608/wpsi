"use client";

import { useState } from "react";
import {
  Atom, BookOpen, ChartNoAxesColumn, ChevronLeft, ChevronRight, Clock,
  Globe, GraduationCap, Landmark, Leaf, Map, Monitor, Orbit, Star,
} from "lucide-react";
import { useCatalog } from "./demo-library";
import type { Book, Resource } from "@/data/study-resources";
import styles from "./study-resources.module.css";

const icons = {
  atom: Atom, bank: Landmark, chart: ChartNoAxesColumn, clock: Clock, computer: Monitor,
  globe: Globe, leaf: Leaf, map: Map, orbit: Orbit, school: GraduationCap,
};
const coverLabels = ["Front cover", "Sample page layout", "Back cover"];

export const money = (value: number) => `₹${value.toLocaleString("en-IN")}`;

function ResourceIcon({ name, size }: { name: string; size: number }) {
  const Icon = icons[name as keyof typeof icons] ?? BookOpen;
  return <Icon size={size} strokeWidth={1.65} aria-hidden="true" />;
}

function Cover({ item, slide = 0 }: { item: Book; slide?: number }) {
  return (
    <div className={`${styles.cover} ${slide === 1 ? styles.coverPage : ""}`} style={{ "--cover-color": item.color } as React.CSSProperties}
      role="img" aria-label={`${item.title} · ${coverLabels[slide]}`}>
      {slide === 0 && <>
        <small>MCQ PREP ZONE</small>
        <strong>{item.title}</strong>
        <ResourceIcon name={item.icon} size={45} />
        <span className={styles.coverBand}>{item.language} · {item.format}</span>
      </>}
      {slide === 1 && <>
        <strong>Inside the guide</strong>
        <span className={styles.pageLines} />
        <ResourceIcon name={item.icon} size={38} />
        <span className={styles.pageLines} />
      </>}
      {slide === 2 && <>
        <strong>Inside this guide</strong>
        <span>{item.subject} · {item.pages} pages</span>
        <ResourceIcon name={item.icon} size={30} />
      </>}
    </div>
  );
}

function SaveButton({ saved, onClick }: { saved: boolean; onClick: () => void }) {
  return (
    <button type="button" className={`${styles.iconButton} ${saved ? styles.isSaved : ""}`} aria-label="Save resource"
      aria-pressed={saved} onClick={onClick}>
      <Star size={17} fill={saved ? "currentColor" : "none"} aria-hidden="true" />
    </button>
  );
}

export function BookMedia({ item, saved, onSave }: {
  item: Book; saved?: boolean; onSave?: () => void;
}) {
  const [slide, setSlide] = useState(0);
  return (
    <div className={styles.media} style={{ backgroundColor: `${item.color}13` }}>
      <span className={`${styles.tag} ${styles.mediaTag}`}>{item.format}</span>
      {onSave && <div className={styles.mediaSave}><SaveButton saved={Boolean(saved)} onClick={onSave} /></div>}
      <button type="button" className={`${styles.iconButton} ${styles.mediaPrev}`} aria-label="Previous cover image"
        onClick={() => setSlide((slide + 2) % 3)}><ChevronLeft size={17} /></button>
      <Cover item={item} slide={slide} />
      <button type="button" className={`${styles.iconButton} ${styles.mediaNext}`} aria-label="Next cover image"
        onClick={() => setSlide((slide + 1) % 3)}><ChevronRight size={17} /></button>
      <div className={styles.dots}>
        {coverLabels.map((label, index) =>
          <button key={label} type="button" aria-label={label} aria-pressed={slide === index} onClick={() => setSlide(index)} />,
        )}
      </div>
    </div>
  );
}

function BundleCovers({ item }: { item: Extract<Resource, { kind: "bundle" }> }) {
  const { resourceItems } = useCatalog();
  return (
    <div className={`${styles.media} ${styles.bundleMedia}`} aria-hidden="true">
      {resourceItems(item.items).slice(0, 3).map(resource => <Cover key={resource.id} item={resource} />)}
    </div>
  );
}

export function Price({ item }: { item: Resource }) {
  const { resourceItems } = useCatalog();
  const listPrice = item.kind === "bundle"
    ? resourceItems(item.items).reduce((sum, resource) => sum + resource.price, 0)
    : item.listPrice;
  return (
    <div className={styles.price}>
      <strong>{item.price ? money(item.price) : "Free"}</strong>
      {listPrice > item.price && <><del>{money(listPrice)}</del><span>Save {money(listPrice - item.price)}</span></>}
    </div>
  );
}

export default function ResourceCard({ item, saved, onSave, onDetails, onAction, actionLabel }: {
  item: Resource; saved: boolean; onSave: () => void; onDetails: () => void; onAction: () => void; actionLabel: string;
}) {
  return (
    <article className={styles.card}>
      {item.kind === "book" && <BookMedia item={item} saved={saved} onSave={onSave} />}
      {item.kind === "bundle" && <BundleCovers item={item} />}
      <div className={styles.cardBody}>
        <div className={styles.meta}>
          {item.kind === "bundle" ? <>
            <span className={styles.tag}>Bundle</span><span>{item.items.length} resources</span>
          </> : <>
            <span className={`${styles.tag} ${item.price ? "" : styles.freeTag}`}>{item.price ? "Paid" : "Free"}</span>
            <span className={styles.tag}>{item.language}</span><span>{item.pages} pages</span>
          </>}
        </div>
        <h3><button type="button" className={styles.titleButton} onClick={onDetails}>{item.title}</button></h3>
        {item.kind === "book" && <p lang="gu" className={styles.muted}>{item.gujaratiTitle}</p>}
        <p className={styles.description}>{item.description}</p>
        {item.kind === "book" && <p className={styles.meta}>{item.exams}</p>}
        <Price item={item} />
        <div className={styles.cardActions}>
          <button type="button" className={styles.button} onClick={onDetails}>
            {item.kind === "bundle" ? "Contents" : "Details"}
          </button>
          <button type="button" className={styles.primary} onClick={onAction}>{actionLabel}</button>
        </div>
      </div>
    </article>
  );
}
