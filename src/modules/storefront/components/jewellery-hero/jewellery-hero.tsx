"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

import { StorefrontImage } from "@/modules/storefront/components/storefront-image";

import { CraftsmanshipSequence, FloatingJewellery } from "./hero-media";
import { HeroSceneCarousel, HERO_SCENES, SCENE_DURATION_MS } from "./hero-scene-carousel";
import { claimArtisanIntro } from "./hero-visit";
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
  const [showFirstCraftIntro, setShowFirstCraftIntro] = useState(false);
  // Idempotent during React Strict Mode effect replay in development.
  const craftClaimRef = useRef<boolean | null>(null);
  const [activeScene, setActiveScene] = useState(0);
  const [pageVisible, setPageVisible] = useState(true);
  const [sceneRun, setSceneRun] = useState(0);
  const reducedMotion = useReducedMotion();
  const timeRemaining = useRef(SCENE_DURATION_MS);
  useHeroMotion(heroRef, phase === "settled" && activeScene === 0 && !paused && !reducedMotion);

  useEffect(() => {
    const onVisibilityChange = () => setPageVisible(document.visibilityState === "visible");
    document.addEventListener("visibilitychange", onVisibilityChange);
    onVisibilityChange();
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, []);

  // Claim the artisan image once for this tab visit. Moving back to slide one
  // (automatically or manually) must never restart the artisan photograph.
  // Do not key the claim off reducedMotion's hydration snapshot: read the actual
  // client preference at the time we initialize the hero.
  useEffect(() => {
    if (craftClaimRef.current === null) {
      let storage: Storage | null = null;
      try { storage = window.sessionStorage; } catch { /* Storage may be blocked. */ }
      craftClaimRef.current = claimArtisanIntro(storage);
    }
    const allowMotion = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const showIntro = craftClaimRef.current && allowMotion;
    setShowFirstCraftIntro(showIntro);
    setPhase(showIntro ? "intro" : "settled");
  }, []);


  // A longer nine-second scene gives the reveal time to complete and the viewer time to admire it.
  // The slide clock is independent of the sketch replay counter. This prevents
  // the intro lifecycle from continually restarting the carousel timer.
  useEffect(() => {
    if (paused || !pageVisible) return;
    const startedAt = performance.now();
    let completed = false;
    const timeout = window.setTimeout(() => {
      completed = true;
      timeRemaining.current = SCENE_DURATION_MS;
      setActiveScene((index) => (index + 1) % HERO_SCENES.length);
      setReplay((current) => current + 1);
      setPhase("settled");
      setShowFirstCraftIntro(false);
    }, timeRemaining.current);
    return () => {
      window.clearTimeout(timeout);
      if (!completed) {
        const elapsed = performance.now() - startedAt;
        timeRemaining.current = Math.max(1, timeRemaining.current - elapsed);
      }
    };
  }, [activeScene, sceneRun, paused, pageVisible, reducedMotion]);

  const chooseScene = useCallback((index: number) => {
    timeRemaining.current = SCENE_DURATION_MS;
    setActiveScene((index + HERO_SCENES.length) % HERO_SCENES.length);
    setReplay((value) => value + 1);
    setSceneRun((value) => value + 1);
    setPhase("settled");
    setShowFirstCraftIntro(false);
  }, []);

  function replayStory() {
    if (reducedMotion) return;
    timeRemaining.current = SCENE_DURATION_MS;
    setActiveScene(0);
    setReplay((current) => current + 1);
    setSceneRun((current) => current + 1);
    setPaused(false);
    // Replay only the jewellery scene, never the once-per-visit artisan photo.
    setShowFirstCraftIntro(false);
    setPhase("settled");
  }

  const finishSequence = useCallback(() => {
    setShowFirstCraftIntro(false);
    setPhase("settled");
  }, []);
  const handleCraftUnavailable = useCallback(() => {
    setCraftAvailable(false);
    setShowFirstCraftIntro(false);
    setPhase("settled");
  }, []);

  return (
    <section
      ref={heroRef}
      className={`${styles.hero} ${fontClassName}`}
      aria-labelledby="jewellery-hero-title"
      data-phase={reducedMotion ? "still" : phase}
      data-paused={paused}
      data-motion={!reducedMotion}
      data-replay-product={activeScene === 0 && replay > 0 && phase === "settled"}
    >
      <div className={styles.atmosphere} aria-hidden="true" />
      <HeroSceneCarousel activeScene={activeScene} replayKey={replay} paused={paused || !pageVisible} reducedMotion={reducedMotion} />
      <div className={styles.topline} aria-hidden="true">
        <span>Artistry in its purest form</span>
        <span>Handcrafted. Considered. Yours.</span>
      </div>

      <div className={styles.composition}>
        <div className={styles.copy}>
          <HeroTypography />
          <HeroActions />
          <p className={styles.signature}><span aria-hidden="true">✧</span> A little of the maker. A little of you.</p>
        </div>

        <div
          key={`media-${activeScene === 0 ? replay : 0}`}
          className={styles.media}
          data-scene-visible={activeScene === 0}
        >
          <FloatingJewellery onUnavailable={finishSequence} />
          {craftAvailable && showFirstCraftIntro && activeScene === 0 && phase === "intro" && (
            <div data-craft-poster><CraftsmanshipSequence onUnavailable={handleCraftUnavailable} /></div>
          )}
          {phase === "intro" && !reducedMotion && activeScene === 0 && (
            <div className={styles.sequenceClock} aria-hidden="true" onAnimationEnd={finishSequence} />
          )}
        </div>
      </div>

      <div className={styles.bottomBar}>
        <a href="#our-craft" className={styles.scrollLink}>
          <span className={styles.scrollLine} aria-hidden="true" />Scroll to discover
        </a>
        {craftAvailable && (
          <button type="button" onClick={replayStory} className={styles.craftPreview} disabled={reducedMotion} aria-label="Replay the jewellery reveal without repeating the artisan introduction">
            <span className={styles.previewImage}>
              <StorefrontImage src="/storefront/kodagu/earring.webp" alt="" width={427} height={640} loading="lazy" />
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
