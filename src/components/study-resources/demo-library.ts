"use client";

import { useMemo, useSyncExternalStore } from "react";
import { getResource, memberIds, resourceItems } from "@/data/study-resources";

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
    return { cart: cart.filter(id => getResource(id)), owned, saved, orders };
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
  return useMemo(() => parse(data), [data]);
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

export function cartSummary(ids: string[]) {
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
