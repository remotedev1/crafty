"use client";

import { useEffect, useState } from "react";
import styles from "./hero-scene-carousel.module.css";

/**
 * The first scene is the existing craftsmanship hero, so this component only
 * renders the four ADDITIONAL backgrounds / jewellery compositions.
 * Backgrounds are remote Unsplash images so no Next image-domain config is needed.
 * Replace these with your own product images and matching SVG drawings in production.
 */
export const HERO_SCENES = [
  { name: "The Creation", palette: "creation", caption: "01 — The artisan", image: "" },
  { name: "Golden Elegance", palette: "golden", caption: "02 — Golden elegance", image: "https://images.unsplash.com/photo-1617038220319-276d3cfab638?auto=format&fit=crop&w=1400&q=85" },
  { name: "Nature's Treasure", palette: "sage", caption: "03 — Nature's treasure", image: "https://images.unsplash.com/photo-1630019852942-f89202989a59?auto=format&fit=crop&w=1400&q=85" },
  { name: "Timeless Beauty", palette: "blush", caption: "04 — Timeless beauty", image: "https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?auto=format&fit=crop&w=1400&q=85" },
  { name: "The Heirloom", palette: "heirloom", caption: "05 — The heirloom", image: "https://images.unsplash.com/photo-1602173574767-37ac01994b2a?auto=format&fit=crop&w=1400&q=85" },
] as const;

export const SCENE_DURATION_MS = 5000;

/** The same line illustration is intentional placeholder artwork, not an exact sketch of each jewel. */
function JewellerySketch() {
  return (
    <svg aria-hidden="true" className={styles.sketch} viewBox="0 0 320 390" fill="none">
      <path className={styles.sketchStroke} d="M47 46c-3 102 42 202 113 230 71-28 116-128 113-230" />
      <path className={styles.sketchStroke} d="M62 47c-1 91 38 174 98 198 60-24 99-107 98-198" />
      <path className={styles.sketchStroke} d="m160 242-26 32 26 48 26-48-26-32Z" />
      <path className={styles.sketchStroke} d="m120 229-20 22 18 31 16-8M200 229l20 22-18 31-16-8" />
      <path className={styles.sketchStroke} d="m160 248-12 24 12 32 12-32-12-24Z" />
      <circle className={styles.sketchStroke} cx="160" cy="238" r="8" />
    </svg>
  );
}

export function HeroSceneCarousel({ activeScene, replayKey, paused, reducedMotion }: Readonly<{
  activeScene: number;
  replayKey: number;
  paused: boolean;
  reducedMotion: boolean;
}>) {
  const [loaded, setLoaded] = useState<Record<number, boolean>>({});
  useEffect(() => {
    // Fetch the next image while this scene is visible; stale loads cannot mutate DOM.
    const indices = [activeScene, (activeScene + 1) % HERO_SCENES.length];
    let cancelled = false;
    for (const index of indices) {
      if (index === 0 || loaded[index]) continue;
      const img = new Image();
      img.src = HERO_SCENES[index].image;
      void img.decode().catch(() => undefined).then(() => {
        if (!cancelled) setLoaded((prev) => ({ ...prev, [index]: true }));
      });
    }
    return () => { cancelled = true; };
  }, [activeScene, loaded]);

  return (
    <div
      className={styles.root}
      aria-hidden="true"
      data-paused={paused ? "true" : "false"}
      data-reduced-motion={reducedMotion ? "true" : "false"}
    >
      {HERO_SCENES.map((scene, index) => (
        <div
          key={scene.name}
          className={`${styles.scene} ${styles[scene.palette]}`}
          data-active={index === activeScene ? "true" : "false"}
        >
          {index > 0 && (
            <div className={styles.sceneArtwork} key={index === activeScene ? `${index}-${replayKey}` : index}>
              <div className={styles.photo} style={{ backgroundImage: `url("${scene.image}")` }} />
              <JewellerySketch />
              <div className={styles.glow} />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
