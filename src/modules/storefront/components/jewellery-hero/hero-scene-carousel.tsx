"use client";

import { useEffect } from "react";
import styles from "./hero-scene-carousel.module.css";

// Exactly five unique jewellery families: earrings, necklace, bracelet, bangles, ring.
// The existing artisan-to-earring intro remains scene one.
export const HERO_SCENES = [
  { name: "The Creation", caption: "01 — The artisan", palette: "creation", image: "" },
  { name: "Golden Elegance", caption: "02 — The necklace", palette: "golden", image: "/storefront/kodagu/necklace.webp" },
  { name: "Woven by Hand", caption: "03 — The bracelet", palette: "sage", image: "/storefront/kodagu/bracelet-hero.webp" },
  { name: "The Golden Circle", caption: "04 — The bangles", palette: "blush", image: "/storefront/kodagu/bangles-hero.webp" },
  { name: "The Heirloom", caption: "05 — The ring", palette: "heirloom", image: "/storefront/kodagu/ring-hero.webp" },
] as const;

// 3s sketch + 2s materialisation + about 4s to appreciate the finished jewel.
export const SCENE_DURATION_MS = 9000;

type SketchVariant = "necklace" | "bracelet" | "bangles" | "ring";

function JewellerySketch({ variant }: Readonly<{ variant: SketchVariant }>) {
  return (
    <svg aria-hidden="true" className={styles.sketch} viewBox="0 0 320 390" fill="none">
      {variant === "necklace" && (
        <>
          <path className={styles.sketchStroke} d="M47 46c-3 102 42 202 113 230 71-28 116-128 113-230" />
          <path className={styles.sketchStroke} d="M62 47c-1 91 38 174 98 198 60-24 99-107 98-198" />
          <path className={styles.sketchStroke} d="m160 242-26 32 26 48 26-48-26-32Z" />
          <path className={styles.sketchStroke} d="m120 229-20 22 18 31 16-8M200 229l20 22-18 31-16-8" />
          <path className={styles.sketchStroke} d="m160 248-12 24 12 32 12-32-12-24Z" />
        </>
      )}
      {variant === "bracelet" && (
        <>
          <path className={styles.sketchStroke} d="M38 197c0-46 55-80 122-80s122 34 122 80-55 80-122 80S38 243 38 197Z" />
          <path className={styles.sketchStroke} d="M52 192c10 30 58 48 108 48s98-18 108-48" />
          <path className={styles.sketchStroke} d="M38 197c10 18 52 38 84 41m76 0c32-3 74-23 84-41" />
          <path className={styles.sketchStroke} d="m160 160 24 31-24 31-24-31 24-31Zm-64 4 18 24-18 24-18-24 18-24Zm128 0 18 24-18 24-18-24 18-24Z" />
          <path className={styles.sketchStroke} d="M61 168c20-19 48-29 99-29s79 10 99 29" />
        </>
      )}
      {variant === "bangles" && (
        <>
          <path className={styles.sketchStroke} d="M46 185c0-54 48-87 112-87s112 33 112 87-48 87-112 87S46 239 46 185Z" />
          <path className={styles.sketchStroke} d="M55 204c19 41 57 56 103 56s84-15 103-56" />
          <path className={styles.sketchStroke} d="M76 214c4-53 51-83 110-83s106 30 106 83-47 83-106 83S76 267 76 214Z" />
          <path className={styles.sketchStroke} d="M84 230c20 37 56 55 102 55s82-18 102-55" />
          <path className={styles.sketchStroke} d="M97 177c29-19 93-24 130-8m-124 50c35-11 96-10 137 6" />
          <path className={styles.sketchStroke} d="m143 177 15-13 15 13-15 13-15-13Zm44 49 15-13 15 13-15 13-15-13Z" />
        </>
      )}
      {variant === "ring" && (
        <>
          <path className={styles.sketchStroke} d="M101 194c-9 64 8 125 59 125s68-61 59-125" />
          <path className={styles.sketchStroke} d="M117 211c-5 52 12 91 43 91s48-39 43-91" />
          <path className={styles.sketchStroke} d="M160 61c-51 0-81 40-81 87 0 50 37 87 81 87s81-37 81-87c0-47-30-87-81-87Z" />
          <path className={styles.sketchStroke} d="M160 84c-36 0-57 30-57 64s21 64 57 64 57-30 57-64-21-64-57-64Z" />
          <path className={styles.sketchStroke} d="m160 68 14 16 20-9 9 20 23 1-1 23 18 13-14 19 10 20-21 10-4 23-23-4-18 18-16-17-22 8-9-21-23-6 6-23-15-17 17-15-4-23 23-4 10-22Z" />
        </>
      )}
    </svg>
  );
}

const SKETCH_TYPES: Record<number, SketchVariant> = {
  1: "necklace", 2: "bracelet", 3: "bangles", 4: "ring",
};

export function HeroSceneCarousel({ activeScene, replayKey, paused, reducedMotion }: Readonly<{
  activeScene: number;
  replayKey: number;
  paused: boolean;
  reducedMotion: boolean;
}>) {
  useEffect(() => {
    // Warm the next image from our own public folder; no third-party image dependencies.
    const next = HERO_SCENES[(activeScene + 1) % HERO_SCENES.length];
    if (!next.image) return;
    const image = new Image();
    image.src = next.image;
  }, [activeScene]);

  return (
    <div className={styles.root} aria-hidden="true" data-paused={paused} data-reduced-motion={reducedMotion}>
      {HERO_SCENES.map((scene, index) => {
        const active = index === activeScene;
        return (
          <div key={scene.name} className={`${styles.scene} ${styles[scene.palette]}`} data-active={active}>
            {index > 0 && active && (
              <div key={`${index}-${replayKey}`} className={styles.sceneArtwork}>
                <JewellerySketch variant={SKETCH_TYPES[index]} />
                <div className={styles.photo} style={{ backgroundImage: `url("${scene.image}")` }} />
                <div className={styles.glow} />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
