"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import {
  parseStoredWishlist,
  serializeWishlist,
  WISHLIST_STORAGE_KEY,
} from "@/modules/wishlist/storage";
import type { WishlistServerSnapshot } from "@/modules/wishlist/types";

type WishlistContextValue = Readonly<{
  productIds: readonly string[];
  count: number;
  authenticated: boolean;
  loading: boolean;
  shareToken: string | null;
  isPublic: boolean;
  isSelected: (productId: string) => boolean;
  toggle: (productId: string) => Promise<boolean>;
  updateSharing: (isPublic: boolean) => Promise<void>;
}>;

const WishlistContext = createContext<WishlistContextValue | null>(null);

function persistGuest(productIds: readonly string[]) {
  try {
    localStorage.setItem(WISHLIST_STORAGE_KEY, serializeWishlist(productIds));
  } catch {
    // Storage can be disabled in private browsing or constrained webviews.
  }
}

async function readJson(response: Response): Promise<WishlistServerSnapshot> {
  if (!response.ok) throw new Error("Wishlist request failed.");
  return (await response.json()) as WishlistServerSnapshot;
}

export function WishlistProvider({ children }: Readonly<{ children: ReactNode }>) {
  const [productIds, setProductIdsState] = useState<readonly string[]>([]);
  const productIdsRef = useRef<readonly string[]>([]);
  const [authenticated, setAuthenticated] = useState(false);
  const [loading, setLoading] = useState(true);
  const [shareToken, setShareToken] = useState<string | null>(null);
  const [isPublic, setIsPublic] = useState(false);
  const authenticatedRef = useRef(false);

  const setProductIds = useCallback((next: readonly string[]) => {
    productIdsRef.current = next;
    setProductIdsState(next);
  }, []);

  const applySnapshot = useCallback(
    (snapshot: WishlistServerSnapshot) => {
      authenticatedRef.current = snapshot.authenticated;
      setAuthenticated(snapshot.authenticated);
      setProductIds(snapshot.productIds);
      setShareToken(snapshot.shareToken);
      setIsPublic(snapshot.isPublic);
    },
    [setProductIds],
  );

  useEffect(() => {
    let cancelled = false;
    const guestIds = parseStoredWishlist(localStorage.getItem(WISHLIST_STORAGE_KEY));
    queueMicrotask(() => {
      if (!cancelled) setProductIds(guestIds);
    });

    const syncServerWishlist = () => {
      void (async () => {
        try {
          const server = await readJson(await fetch("/api/wishlist", { cache: "no-store" }));
          if (cancelled) return;
          if (server.authenticated && guestIds.length) {
            const merged = await readJson(
              await fetch("/api/wishlist/merge", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ productIds: guestIds }),
              }),
            );
            if (cancelled) return;
            applySnapshot(merged);
            localStorage.removeItem(WISHLIST_STORAGE_KEY);
          } else {
            applySnapshot(server.authenticated ? server : { ...server, productIds: guestIds });
          }
        } catch {
          if (!cancelled) setAuthenticated(false);
        } finally {
          if (!cancelled) setLoading(false);
        }
      })();
    };

    const idleWindow = window as Window & {
      requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    const idleId = idleWindow.requestIdleCallback?.(syncServerWishlist, { timeout: 400 });
    const timeoutId = idleId === undefined ? window.setTimeout(syncServerWishlist, 75) : null;

    const onStorage = (event: StorageEvent) => {
      if (event.key === WISHLIST_STORAGE_KEY && !authenticatedRef.current) {
        setProductIds(parseStoredWishlist(event.newValue));
      }
    };
    window.addEventListener("storage", onStorage);
    return () => {
      cancelled = true;
      if (idleId !== undefined) idleWindow.cancelIdleCallback?.(idleId);
      if (timeoutId !== null) window.clearTimeout(timeoutId);
      window.removeEventListener("storage", onStorage);
    };
  }, [applySnapshot, setProductIds]);

  const toggle = useCallback(
    async (productId: string) => {
      if (!productId || productId.startsWith("demo-")) return false;
      const current = productIdsRef.current;
      const wasSelected = current.includes(productId);
      const next = wasSelected ? current.filter((id) => id !== productId) : [productId, ...current];
      setProductIds(next);

      if (!authenticated) {
        persistGuest(next);
        return !wasSelected;
      }

      try {
        const snapshot = await readJson(
          await fetch("/api/wishlist", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ productId, selected: !wasSelected }),
          }),
        );
        applySnapshot(snapshot);
        return snapshot.productIds.includes(productId);
      } catch {
        setProductIds(current);
        return wasSelected;
      }
    },
    [applySnapshot, authenticated, setProductIds],
  );

  const updateSharing = useCallback(
    async (nextPublic: boolean) => {
      if (!authenticated) return;
      const snapshot = await readJson(
        await fetch("/api/wishlist/share", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ isPublic: nextPublic }),
        }),
      );
      applySnapshot(snapshot);
    },
    [applySnapshot, authenticated],
  );

  const value = useMemo<WishlistContextValue>(
    () => ({
      productIds,
      count: productIds.length,
      authenticated,
      loading,
      shareToken,
      isPublic,
      isSelected: (productId) => productIds.includes(productId),
      toggle,
      updateSharing,
    }),
    [authenticated, isPublic, loading, productIds, shareToken, toggle, updateSharing],
  );

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}

export function useWishlist(): WishlistContextValue {
  const value = useContext(WishlistContext);
  if (!value) throw new Error("useWishlist must be used inside WishlistProvider.");
  return value;
}
