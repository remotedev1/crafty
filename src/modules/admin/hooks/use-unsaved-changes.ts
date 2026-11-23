"use client";

import { useCallback, useEffect, useRef, type MouseEvent } from "react";

/** Prevent accidental unload/cancel after edits without interfering with server actions. */
export function useUnsavedChanges() {
  const changed = useRef(false);
  useEffect(() => {
    const guard = (event: BeforeUnloadEvent) => {
      if (!changed.current) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", guard);
    return () => window.removeEventListener("beforeunload", guard);
  }, []);
  const markDirty = useCallback(() => { changed.current = true; }, []);
  const markClean = useCallback(() => { changed.current = false; }, []);
  const confirmDiscard = useCallback((event: MouseEvent<HTMLAnchorElement>) => {
    if (changed.current && !window.confirm("Discard your unsaved changes?")) event.preventDefault();
  }, []);
  return { markDirty, markClean, confirmDiscard };
}
