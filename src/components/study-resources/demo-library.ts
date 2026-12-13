"use client";

import { createContext, useContext, useMemo, useSyncExternalStore } from "react";
import { createCatalog, memberIds } from "@/data/study-resources";

export const CatalogContext = createContext<ReturnType<typeof createCatalog> | null>(null);
export function useCatalog() {
  const catalog = useContext(CatalogContext);
  if (!catalog) throw new Error("Missing study catalog.");
  return catalog;
}

type Order = { id: string; items: string[]; total: number; physical: boolean; date: string };
type Library = {
  cart: string[];
  owned: string[];
  saved: string[];
  orders: Order[];
};

const emptyLibrary: Library = { cart: [], owned: [], saved: [], orders: [] };
const emptySnapshot = JSON.stringify(emptyLibrary);
const storageKey = "mcq-prepzone-demo-study-resources";
const listeners = new Set<() => void>();
let fallbackSnapshot: string | undefined;

function snapshot() {
  try {
    return fallbackSnapshot ?? localStorage.getItem(storageKey) ?? emptySnapshot;
  } catch {
    return fallbackSnapshot ?? emptySnapshot;
  }
}

function parse(data: string): Library {
  try {
    const { cart, owned, saved, orders }: Library = { ...emptyLibrary, ...JSON.parse(data) };
    return { cart, owned, saved, orders };
  } catch {
    return emptyLibrary;
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const handleStorage = (event: StorageEvent) => {
    if (event.key === storageKey || event.key === null) listener();
  };
  window.addEventListener("storage", handleStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", handleStorage);
  };
}

export function useDemoLibrary() {
  const data = useSyncExternalStore(subscribe, snapshot, () => emptySnapshot);
  const { getResource } = useCatalog();
  return useMemo(() => {
    const library = parse(data);
    return { ...library, cart: library.cart.filter(id => getResource(id)) };
  }, [data, getResource]);
}

export function updateLibrary(update: (library: Library) => Library) {
  const data = JSON.stringify(update(parse(snapshot())));
  try {
    localStorage.setItem(storageKey, data);
    fallbackSnapshot = undefined;
  } catch {
    fallbackSnapshot = data;
  }
  listeners.forEach(listener => listener());
}

export function cartSummary(ids: string[], { getResource, resourceItems }: ReturnType<typeof createCatalog>) {
  const items = ids.flatMap(id => {
    const item = getResource(id);
    return item ? [item] : [];
  });
  const members = Array.from(new Set(items.flatMap(memberIds)));
  const physical = resourceItems(members).some(item => item.format === "Physical");
  const subtotal = items.reduce((sum, item) => sum + item.price, 0);
  const delivery = physical ? 49 : 0;
  return { items, members, physical, subtotal, delivery, total: subtotal + delivery };
}
