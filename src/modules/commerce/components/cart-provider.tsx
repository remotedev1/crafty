"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";

import type { CartLineInput } from "@/modules/commerce/types";

const STORAGE_KEY = "crafty-cart-v1";
const CART_EVENT = "crafty-cart-change";
const EMPTY_LINES: readonly CartLineInput[] = [];
let cachedRaw = "";
let cachedLines: readonly CartLineInput[] = EMPTY_LINES;

function parseLines(raw: string | null): readonly CartLineInput[] {
  const normalizedRaw = raw ?? "";
  if (normalizedRaw === cachedRaw) return cachedLines;
  try {
    const parsed = JSON.parse(normalizedRaw || "[]") as unknown;
    if (!Array.isArray(parsed)) return EMPTY_LINES;
    cachedLines = parsed.flatMap((item) => {
      if (!item || typeof item !== "object") return [];
      const row = item as Record<string, unknown>;
      const variantId = typeof row.variantId === "string" ? row.variantId : "";
      const quantity = Number(row.quantity);
      return variantId && Number.isInteger(quantity) && quantity > 0
        ? [{ variantId, quantity: Math.min(quantity, 10) }]
        : [];
    });
    cachedRaw = normalizedRaw;
    return cachedLines;
  } catch {
    return EMPTY_LINES;
  }
}

function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(CART_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(CART_EVENT, callback);
  };
}
function snapshot() {
  return parseLines(window.localStorage.getItem(STORAGE_KEY));
}
function serverSnapshot() {
  return EMPTY_LINES;
}
function commit(lines: readonly CartLineInput[]) {
  cachedRaw = JSON.stringify(lines);
  cachedLines = lines;
  window.localStorage.setItem(STORAGE_KEY, cachedRaw);
  window.dispatchEvent(new Event(CART_EVENT));
}

type CartContextValue = Readonly<{
  lines: readonly CartLineInput[];
  count: number;
  add: (variantId: string, quantity?: number) => void;
  update: (variantId: string, quantity: number) => void;
  remove: (variantId: string) => void;
  clear: () => void;
}>;
const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: Readonly<{ children: ReactNode }>) {
  const lines = useSyncExternalStore(subscribe, snapshot, serverSnapshot);
  const add = useCallback((variantId: string, quantity = 1) => {
    const current = snapshot();
    const existing = current.find((line) => line.variantId === variantId);
    commit(
      existing
        ? current.map((line) =>
            line.variantId === variantId
              ? { ...line, quantity: Math.min(10, line.quantity + quantity) }
              : line,
          )
        : [...current, { variantId, quantity: Math.min(10, quantity) }],
    );
  }, []);
  const update = useCallback((variantId: string, quantity: number) => {
    const current = snapshot();
    commit(
      quantity <= 0
        ? current.filter((line) => line.variantId !== variantId)
        : current.map((line) =>
            line.variantId === variantId ? { ...line, quantity: Math.min(10, quantity) } : line,
          ),
    );
  }, []);
  const remove = useCallback(
    (variantId: string) => commit(snapshot().filter((line) => line.variantId !== variantId)),
    [],
  );
  const clear = useCallback(() => commit([]), []);
  const value = useMemo(
    () => ({
      lines,
      count: lines.reduce((sum, line) => sum + line.quantity, 0),
      add,
      update,
      remove,
      clear,
    }),
    [add, clear, lines, remove, update],
  );
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const value = useContext(CartContext);
  if (!value) throw new Error("useCart must be used inside CartProvider.");
  return value;
}
