"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import type { StallEvent } from "./events";
import styles from "./stall-events.module.css";

const GALLERY_MS = 4800;

function imageLabel(event: StallEvent, index: number) {
  return `${event.title} — photo ${index + 1} of ${event.images.length}`;
}

function EventDialog({ event, onClose, liked, count: reactionCount, busy, error, onToggle }: Readonly<{
  event: StallEvent;
  onClose: () => void;
  liked: boolean;
  count: number | null;
  busy: boolean;
  error: string | null;
  onToggle: () => void;
}>) {
  const [index, setIndex] = useState(0);
  const [interacted, setInteracted] = useState(false);
  const [playing, setPlaying] = useState(true);
  const [visible, setVisible] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);
  const modalRef = useRef<HTMLDivElement>(null);
  const lastFocusRef = useRef<HTMLElement | null>(null);
  const touchStart = useRef<number | null>(null);
  const count = event.images.length;
  const go = useCallback((step: number) => {
    setIndex((current) => (current + step + count) % count);
  }, [count]);

  useEffect(() => {
    lastFocusRef.current = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    modalRef.current?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
      lastFocusRef.current?.focus();
    };
  }, []);

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updateMotion = () => setReducedMotion(motion.matches);
    updateMotion();
    motion.addEventListener("change", updateMotion);
    return () => motion.removeEventListener("change", updateMotion);
  }, []);

  useEffect(() => {
    const update = () => setVisible(document.visibilityState === "visible");
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);

  useEffect(() => {
    if (count <= 1 || interacted || !playing || reducedMotion || !visible) return;
    const id = window.setInterval(() => go(1), GALLERY_MS);
    return () => window.clearInterval(id);
  }, [count, interacted, playing, reducedMotion, visible, go]);

  function keyDown(e: KeyboardEvent) {
    if (e.key === "Escape") onClose();
    if (count > 1 && (e.key === "ArrowRight" || e.key === "ArrowLeft")) {
      e.preventDefault();
      setInteracted(true);
      go(e.key === "ArrowRight" ? 1 : -1);
    }
    if (e.key === "Tab") {
      const focusable = Array.from(modalRef.current?.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ) ?? []);
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) return;
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  }

  return (
    <div className={styles.overlay} onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div ref={modalRef} className={styles.dialog} role="dialog" aria-modal="true" aria-labelledby="stall-dialog-title" tabIndex={-1} onKeyDown={keyDown}>
        <button className={styles.close} type="button" onClick={onClose} aria-label="Close event details">×</button>
        <div className={styles.gallery} onTouchStart={(e) => { touchStart.current = e.touches[0]?.clientX ?? null; }} onTouchEnd={(e) => {
          const end = e.changedTouches[0]?.clientX;
          if (touchStart.current !== null && end !== undefined && Math.abs(end - touchStart.current) > 45 && count > 1) {
            setInteracted(true);
            go(end < touchStart.current ? 1 : -1);
          }
          touchStart.current = null;
        }}>
          {/* Intentionally one active image to avoid redundant screen-reader output. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img key={event.images[index].src} className={styles.galleryImage} src={event.images[index].src} alt={event.images[index].alt} />
          {count > 1 && <>
            <button type="button" className={`${styles.galleryArrow} ${styles.prev}`} aria-label="Previous photo" onClick={() => { setInteracted(true); go(-1); }}>‹</button>
            <button type="button" className={`${styles.galleryArrow} ${styles.next}`} aria-label="Next photo" onClick={() => { setInteracted(true); go(1); }}>›</button>
            <span className={styles.imageCounter} aria-live="polite">{imageLabel(event, index)}</span>
          </>}
        </div>
        <div className={styles.dialogBody}>
          <p className={styles.eyebrow}>Crafty · moments & markets</p>
          <h3 id="stall-dialog-title" className={styles.dialogTitle}>{event.title}</h3>
          <p className={styles.description}>{event.description}</p>
          <div className={styles.facts}>
            <p><span>When</span>{event.startsAt ? new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(new Date(event.startsAt)) : "Date to be announced"}</p>
            <p><span>Where</span>{[event.venue, event.city].filter(Boolean).join(", ") || "Venue to be announced"}</p>
            {event.stallNumber && <p><span>Stall</span>{event.stallNumber}</p>}
          </div>
          <div className={styles.dialogActions}>
            {event.mapsUrl && <a className={styles.actionPrimary} href={event.mapsUrl} target="_blank" rel="noopener noreferrer">Get directions ↗</a>}
            <button type="button" className={styles.appreciate} aria-pressed={liked} onClick={onToggle} disabled={busy}>
              <span aria-hidden="true">♡</span> {liked ? "Appreciated — thank you" : "Give a thumbs up"}{reactionCount !== null ? ` · ${reactionCount}` : ""}
            </button>
            {count > 1 && (interacted || reducedMotion) && <button type="button" className={styles.galleryPlay} onClick={() => { setInteracted(false); setPlaying(true); }} aria-label="Resume automatic photo slideshow">Play gallery ↻</button>}
            {count > 1 && !interacted && !reducedMotion && <button type="button" className={styles.galleryPlay} onClick={() => setPlaying(!playing)}>{playing ? "Pause gallery" : "Play gallery"}</button>}
          </div>
          {error && <p className={styles.demoNote} role="alert">{error}</p>}
        </div>
      </div>
    </div>
  );
}

export function StallEvents({ events }: Readonly<{ events: StallEvent[] }>) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [reactions, setReactions] = useState<Record<string, { liked: boolean; count: number }>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const selected = events.find((event) => event.id === selectedId);
  const endpoint = (id: string) => `/api/stall-events/${encodeURIComponent(id)}/reaction`;

  const loadReaction = useCallback(async (eventId: string) => {
    const response = await fetch(endpoint(eventId), { credentials: "same-origin", cache: "no-store" });
    if (!response.ok) throw new Error("Unable to load event appreciation");
    const data = await response.json() as { liked: boolean; count: number };
    setReactions((old) => ({ ...old, [eventId]: data }));
    return data;
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    let cancelled = false;
    void loadReaction(selectedId).catch(() => {
      if (!cancelled) setErrors((old) => ({ ...old, [selectedId]: "Appreciation is currently unavailable." }));
    });
    return () => { cancelled = true; };
  }, [selectedId, loadReaction]);

  async function toggle(eventId: string) {
    if (busy) return;
    setBusy(eventId);
    setErrors((old) => ({ ...old, [eventId]: "" }));
    try {
      const current = reactions[eventId] ?? await loadReaction(eventId);
      const response = await fetch(endpoint(eventId), {
        method: "POST", credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ liked: !current.liked }),
      });
      if (!response.ok) throw new Error(response.status === 429 ? "Too many reactions. Please try again later." : "Couldn't save appreciation. Please try again.");
      const result = await response.json() as { liked: boolean; count: number };
      setReactions((old) => ({ ...old, [eventId]: result }));
    } catch (error) {
      setErrors((old) => ({ ...old, [eventId]: error instanceof Error ? error.message : "Reaction unavailable" }));
    } finally { setBusy(null); }
  }
  if (events.length === 0) return (
    <section id="events" className={styles.section} aria-labelledby="stall-heading">
      <div className={styles.container}><div className={styles.heading}><div><p className={styles.eyebrow}>Beyond the studio · In person</p><h2 id="stall-heading">Meet us at the <em>market.</em></h2><p>Our next public stall will be announced here. Discover our jewellery collection in the meantime.</p></div></div></div>
    </section>
  );
  return (
    <section id="events" className={styles.section} aria-labelledby="stall-heading">
      <div className={styles.container}>
        <div className={styles.heading}>
          <div>
            <p className={styles.eyebrow}>Beyond the studio · In person</p>
            <h2 id="stall-heading">Meet us at the <em>market.</em></h2>
            <p>See the details up close, discover the stories, and connect with the makers.</p>
          </div>
          <span className={styles.sectionMark} aria-hidden="true">✧</span>
        </div>
        <div className={styles.eventGrid}>
          {events.map((event, i) => (
            <article className={styles.eventCard} key={event.id}>
              <button type="button" className={styles.eventImageButton} aria-label={`View ${event.title} photos and details`} onClick={() => setSelectedId(event.id)}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={event.images[0]?.src ?? "/storefront/product-placeholder.svg"} alt={event.images[0]?.alt ?? event.title} loading="lazy" />
                <span className={styles.imageAction}>View the story <span aria-hidden="true">↗</span></span>
              </button>
              <div className={styles.eventInfo}>
                <div className={styles.eventMeta}><span>{String(i + 1).padStart(2, "0")} / Moments & markets</span><span>{event.status === "past" ? "Past event" : "Visit us"}</span></div>
                <h3>{event.title}</h3>
                <p>{event.city || "Location to be announced"}</p>
                <div className={styles.cardActions}>
                  <button type="button" className={styles.cardView} onClick={() => setSelectedId(event.id)}>Explore event <span aria-hidden="true">↗</span></button>
                  <button type="button" className={styles.cardLike} aria-pressed={Boolean(reactions[event.id]?.liked)} aria-label={`${Boolean(reactions[event.id]?.liked) ? "Remove appreciation for" : "Appreciate"} ${event.title}`} onClick={() => { void toggle(event.id); }} disabled={busy === event.id}><span aria-hidden="true">♡</span> {Boolean(reactions[event.id]?.liked) ? "Thank you" : "Appreciate"}</button>
                </div>
              </div>
            </article>
          ))}
        </div>

      </div>
      {selected && <EventDialog key={selected.id} event={selected} onClose={() => setSelectedId(null)} liked={Boolean(reactions[selected.id]?.liked)} count={reactions[selected.id]?.count ?? null} busy={busy === selected.id} error={errors[selected.id] ?? null} onToggle={() => { void toggle(selected.id); }} />}
    </section>
  );
}
