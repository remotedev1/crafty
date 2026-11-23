"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

import { StorefrontImage } from "@/modules/storefront/components/storefront-image";

import { CraftsmanshipSequence, FloatingJewellery } from "./hero-media";
import { HeroSceneCarousel, HERO_SCENES, SCENE_DURATION_MS } from "./hero-scene-carousel";
import { useHeroMotion, useReducedMotion } from "./use-hero-motion";
import styles from "./jewellery-hero.module.css";

export function HeroArrow({ diagonal = false }: Readonly<{ diagonal?: boolean }>) {
  return (
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" className={diagonal ? styles.diagonalArrow : undefined}>
      <path d="M4 12h15m-6-6 6 6-6 6" stroke="currentColor" strokeWidth="1.25" />
    </svg>
  );
}

// IMPORTANT: Preserved verbatim from the supplied component.
function HeroTypography() {
  return (
    <>
      <p className={styles.eyebrow}>
        <span aria-hidden="true" />
        The art of handcrafted jewellery
      </p>
      <h1 id="jewellery-hero-title" className={styles.title} aria-label="Where Art Becomes Adornment.">
        <span className={styles.lineMask}><span>Where Art</span></span>
        <span className={styles.lineMask}><span>Becomes</span></span>
        <span className={styles.lineMask}><em>Adornment.</em></span>
      </h1>
      <p className={styles.description}>
        Thoughtfully designed. Beautifully handmade. Each piece tells a story of artistry, passion,
        and timeless elegance.
      </p>
    </>
  );
}

function HeroActions() {
  return (
    <div className={styles.actions}>
      <Link href="/shop" className={styles.primaryLink}>Explore Collection<HeroArrow /></Link>
      <Link href="#our-craft" className={styles.secondaryLink}>Discover Our Craft<HeroArrow diagonal /></Link>
    </div>
  );
}

export function JewelleryHero({ fontClassName }: Readonly<{ fontClassName: string }>) {
  const heroRef = useRef<HTMLElement>(null);
  const [phase, setPhase] = useState<"still" | "intro" | "settled">("still");
  const [paused, setPaused] = useState(false);
  const [replay, setReplay] = useState(0);
  const [craftAvailable, setCraftAvailable] = useState(true);
  const [activeScene, setActiveScene] = useState(0);
  const [pageVisible, setPageVisible] = useState(true);
  const reducedMotion = useReducedMotion();
  const timeRemaining = useRef(SCENE_DURATION_MS);
  useHeroMotion(heroRef, phase === "settled" && activeScene === 0 && !paused && !reducedMotion);

  useEffect(() => {
    const onVisibilityChange = () => setPageVisible(document.visibilityState === "visible");
    document.addEventListener("visibilitychange", onVisibilityChange);
    onVisibilityChange();
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, []);

  useEffect(() => {
    if (reducedMotion) return;
    let cancelled = false;
    const hero = heroRef.current;
    const images = Array.from(hero?.querySelectorAll<HTMLImageElement>("figure img, [data-craft-poster] img") ?? []);
    const deadline = window.setTimeout(() => { cancelled = true; setPhase("settled"); }, 1200);
    void Promise.all(images.map((image) => image.decode()))
      .then(() => {
        if (!cancelled && window.scrollY < 80 && document.visibilityState === "visible") setPhase("intro");
        else if (!cancelled) setPhase("settled");
      })
      .catch(() => { if (!cancelled) setPhase("settled"); })
      .finally(() => window.clearTimeout(deadline));
    return () => { cancelled = true; window.clearTimeout(deadline); };
  }, [reducedMotion]);

  // The slide clock is independent of the sketch replay counter. This prevents
  // the intro lifecycle from continually restarting the carousel timer.
  useEffect(() => {
    if (reducedMotion || paused || !pageVisible) return;
    const startedAt = performance.now();
    let completed = false;
    const timeout = window.setTimeout(() => {
      completed = true;
      timeRemaining.current = SCENE_DURATION_MS;
      setActiveScene((index) => (index + 1) % HERO_SCENES.length);
      setReplay((current) => current + 1);
    }, timeRemaining.current);
    return () => {
      window.clearTimeout(timeout);
      if (!completed) {
        const elapsed = performance.now() - startedAt;
        timeRemaining.current = Math.max(1, timeRemaining.current - elapsed);
      }
    };
  }, [activeScene, paused, pageVisible, reducedMotion]);

  const chooseScene = useCallback((index: number) => {
    timeRemaining.current = SCENE_DURATION_MS;
    setActiveScene((index + HERO_SCENES.length) % HERO_SCENES.length);
    setReplay((value) => value + 1);
  }, []);

  function replayStory() {
    if (reducedMotion || !craftAvailable) return;
    timeRemaining.current = SCENE_DURATION_MS;
    setActiveScene(0);
    setReplay((current) => current + 1);
    setPaused(false);
    setPhase("intro");
  }

  const finishSequence = useCallback(() => setPhase("settled"), []);
  const handleCraftUnavailable = useCallback(() => { setCraftAvailable(false); setPhase("settled"); }, []);

  return (
    <section
      ref={heroRef}
      className={`${styles.hero} ${fontClassName}`}
      aria-labelledby="jewellery-hero-title"
      data-phase={reducedMotion ? "still" : phase}
      data-paused={paused}
      data-motion={!reducedMotion}
      style={{ position: "relative", isolation: "isolate" }}
    >
      <div className={styles.atmosphere} aria-hidden="true" />
      <HeroSceneCarousel activeScene={activeScene} replayKey={replay} paused={paused || !pageVisible} reducedMotion={reducedMotion} />
      <div className={styles.topline} aria-hidden="true" style={{ position: "relative", zIndex: 6 }}>
        <span>Artistry in its purest form</span>
        <span>Handcrafted. Considered. Yours.</span>
      </div>

      <div className={styles.composition} style={{ position: "relative", zIndex: 4 }}>
        <div key={`copy-${activeScene === 0 ? replay : 0}`} className={styles.copy} style={{ position: "relative", zIndex: 6 }}>
          <HeroTypography />
          <HeroActions />
          <p className={styles.signature}><span aria-hidden="true">✧</span> A little of the maker. A little of you.</p>
        </div>

        <div
          key={`media-${activeScene === 0 ? replay : 0}`}
          className={styles.media}
          style={{ opacity: activeScene === 0 ? 1 : 0, transition: "opacity 1200ms ease", pointerEvents: activeScene === 0 ? "auto" : "none" }}
        >
          <FloatingJewellery onUnavailable={finishSequence} />
          {craftAvailable && (
            <div data-craft-poster><CraftsmanshipSequence onUnavailable={handleCraftUnavailable} /></div>
          )}
          {phase === "intro" && !reducedMotion && activeScene === 0 && (
            <div className={styles.sequenceClock} aria-hidden="true" onAnimationEnd={finishSequence} />
          )}
        </div>
      </div>

      <div className={styles.bottomBar} style={{ position: "relative", zIndex: 6 }}>
        <a href="#our-craft" className={styles.scrollLink}>
          <span className={styles.scrollLine} aria-hidden="true" />Scroll to discover
        </a>
        {craftAvailable && (
          <button type="button" onClick={replayStory} className={styles.craftPreview} disabled={reducedMotion} aria-label="Replay the craftsmanship to jewellery story">
            <span className={styles.previewImage}>
              <StorefrontImage src="/storefront/cinematic/artisan.webp" alt="" width={1200} height={1800} loading="lazy" />
              <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="m9 6 9 6-9 6V6Z" stroke="currentColor" strokeWidth="1.2" /></svg>
            </span>
            <span><span className={styles.previewEyebrow}>From hand to heirloom</span><span className={styles.previewTitle}>The making of a masterpiece</span></span>
            <HeroArrow diagonal />
          </button>
        )}
        <div className={styles.motionControls}>
          <span className={styles.chapter} aria-hidden="true">
            {activeScene === 0 ? (phase === "intro" && !reducedMotion ? "01 — The artisan" : "02 — The adornment") : HERO_SCENES[activeScene].caption}
          </span>
          <nav aria-label="Jewellery hero slides" style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <button type="button" onClick={() => chooseScene(activeScene - 1)} aria-label="Previous hero slide" style={navButtonStyle}>‹</button>
            {HERO_SCENES.map((scene, index) => (
              <button
                type="button" key={scene.name}
                onClick={() => chooseScene(index)}
                aria-label={`Show slide ${index + 1}: ${scene.name}`}
                aria-current={activeScene === index ? "true" : undefined}
                title={scene.name}
                style={{ width: activeScene === index ? 20 : 8, height: 8, borderRadius: 20, border: 0, background: "currentColor", opacity: activeScene === index ? 1 : .35, cursor: "pointer", transition: "width 400ms ease, opacity 400ms ease" }}
              />
            ))}
            <button type="button" onClick={() => chooseScene(activeScene + 1)} aria-label="Next hero slide" style={navButtonStyle}>›</button>
          </nav>
          {!reducedMotion && (
            <button type="button" className={styles.pauseButton} onClick={() => setPaused((value) => !value)} aria-pressed={paused} aria-label={paused ? "Resume hero animation" : "Pause hero animation"}>
              <svg aria-hidden="true" width="16" height="16" viewBox="0 0 20 20" fill="none">
                {paused ? <path d="m7 4 9 6-9 6V4Z" stroke="currentColor" /> : <path d="M7 4v12M13 4v12" stroke="currentColor" strokeWidth="1.5" />}
              </svg>
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

const navButtonStyle = {
  border: 0, background: "transparent", color: "inherit", fontSize: 24,
  padding: "4px 6px", lineHeight: 1, cursor: "pointer",
} as const;
