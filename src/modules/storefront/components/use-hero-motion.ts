"use client";

import { useEffect, useSyncExternalStore, type RefObject } from "react";

const reducedMotionQuery = "(prefers-reduced-motion: reduce)";

function subscribeToMotion(callback: () => void) {
  const query = window.matchMedia(reducedMotionQuery);
  query.addEventListener("change", callback);
  return () => query.removeEventListener("change", callback);
}

export function useReducedMotion() {
  return useSyncExternalStore(
    subscribeToMotion,
    () => window.matchMedia(reducedMotionQuery).matches,
    () => true,
  );
}

/** Interpolate CSS variables only while the pointer or scroll position is changing. */
export function useHeroMotion(ref: RefObject<HTMLElement | null>, enabled: boolean) {
  useEffect(() => {
    const hero = ref.current;
    if (!hero || !enabled) return;

    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
    let frame = 0;
    let previousTime = 0;
    let visible = true;
    let currentX = 0;
    let currentY = 0;
    let currentScroll = 0;
    let targetX = 0;
    let targetY = 0;
    let targetScroll = 0;

    function render(time: number) {
      frame = 0;
      const blend = 1 - Math.exp(-Math.min(time - previousTime || 16, 64) / 100);
      previousTime = time;
      currentX += (targetX - currentX) * blend;
      currentY += (targetY - currentY) * blend;
      currentScroll += (targetScroll - currentScroll) * blend;
      hero!.style.setProperty("--pointer-x", `${currentX.toFixed(2)}px`);
      hero!.style.setProperty("--pointer-y", `${currentY.toFixed(2)}px`);
      hero!.style.setProperty("--scroll-y", `${(currentScroll * 30).toFixed(2)}px`);
      hero!.style.setProperty("--glow-opacity", (1 - currentScroll * 0.8).toFixed(3));
      if (
        visible &&
        (Math.abs(targetX - currentX) > 0.02 ||
          Math.abs(targetY - currentY) > 0.02 ||
          Math.abs(targetScroll - currentScroll) > 0.002)
      )
        frame = requestAnimationFrame(render);
    }

    function schedule() {
      if (!frame && visible && document.visibilityState === "visible") {
        previousTime = 0;
        frame = requestAnimationFrame(render);
      }
    }

    function move(event: PointerEvent) {
      if (!finePointer.matches || event.pointerType === "touch") return;
      const bounds = hero!.getBoundingClientRect();
      targetX = ((event.clientX - bounds.left) / bounds.width - 0.5) * 18;
      targetY = ((event.clientY - bounds.top) / bounds.height - 0.5) * 12;
      schedule();
    }

    function resetPointer() {
      targetX = 0;
      targetY = 0;
      schedule();
    }

    function scroll() {
      const bounds = hero!.getBoundingClientRect();
      targetScroll = Math.max(0, Math.min(1, -bounds.top / bounds.height));
      schedule();
    }

    const observer = new IntersectionObserver(([entry]) => {
      visible = Boolean(entry?.isIntersecting);
      hero.dataset.inView = String(visible);
      if (visible) scroll();
      else {
        cancelAnimationFrame(frame);
        frame = 0;
      }
    });
    observer.observe(hero);
    hero.addEventListener("pointermove", move, { passive: true });
    hero.addEventListener("pointerleave", resetPointer);
    window.addEventListener("scroll", scroll, { passive: true });
    document.addEventListener("visibilitychange", scroll);
    scroll();

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      hero.removeEventListener("pointermove", move);
      hero.removeEventListener("pointerleave", resetPointer);
      window.removeEventListener("scroll", scroll);
      document.removeEventListener("visibilitychange", scroll);
      for (const property of ["--pointer-x", "--pointer-y", "--scroll-y", "--glow-opacity"]) {
        hero.style.removeProperty(property);
      }
      delete hero.dataset.inView;
    };
  }, [ref, enabled]);
}
