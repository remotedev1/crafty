"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { StorefrontImage } from "@/modules/storefront/components/storefront-image";

import styles from "./jewellery-hero.module.css";

export function CraftsmanshipSequence({ onUnavailable }: Readonly<{ onUnavailable: () => void }>) {
  const sceneRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let cancelled = false;
    const image = sceneRef.current?.querySelector("img");
    // An image may fail before hydration attaches its error handler.
    void image?.decode().catch(() => {
      if (!cancelled) onUnavailable();
    });
    return () => {
      cancelled = true;
    };
  }, [onUnavailable]);
  return (
    <div ref={sceneRef} className={styles.craftScene} aria-hidden="true">
      <StorefrontImage
        src="/storefront/cinematic/artisan.webp"
        alt=""
        width={1200}
        height={1800}
        loading="eager"
        fetchPriority="high"
        className={styles.craftImage}
        onError={onUnavailable}
      />
      <span className={styles.craftSceneLabel}>Every masterpiece begins by hand.</span>
    </div>
  );
}

export function FloatingJewellery({ onUnavailable }: Readonly<{ onUnavailable: () => void }>) {
  const [asset, setAsset] = useState<"earring" | "necklace" | "unavailable">("earring");
  const figureRef = useRef<HTMLElement>(null);

  const handleError = useCallback(() => {
    setAsset((current) =>
      current !== asset ? current : current === "earring" ? "necklace" : "unavailable",
    );
    onUnavailable();
  }, [asset, onUnavailable]);

  useEffect(() => {
    let cancelled = false;
    const image = figureRef.current?.querySelector("img");
    void image?.decode().catch(() => {
      if (!cancelled) handleError();
    });
    return () => {
      cancelled = true;
    };
  }, [asset, handleError]);

  return (
    <figure
      ref={figureRef}
      className={styles.jewellery}
      aria-label="The leaf motif, an intricate gold-toned jewellery study"
    >
      <div className={styles.halo} aria-hidden="true" />
      <div className={styles.orbit} aria-hidden="true">
        <span />
      </div>
      <div className={styles.jewelReveal}>
        <div className={styles.jewelParallax}>
          <div className={styles.jewelFloat}>
            {asset !== "unavailable" ? (
              <StorefrontImage
                key={asset}
                src={`/storefront/kodagu/${asset}.webp`}
                alt={
                  asset === "earring"
                    ? "Intricately detailed gold-toned leaf earring"
                    : "Gold-toned necklace with five delicate leaf pendants"
                }
                width={asset === "earring" ? 427 : 720}
                height={asset === "earring" ? 640 : 720}
                loading="eager"
                fetchPriority="high"
                onError={handleError}
                className={asset === "earring" ? styles.jewelImage : styles.necklaceImage}
              />
            ) : (
              <div className={styles.jewelFallback}>
                <span aria-hidden="true">✧</span>
                <p>
                  Artistry in
                  <br />
                  <em>every detail.</em>
                </p>
              </div>
            )}
            {asset === "earring" && <span className={styles.jewelLight} aria-hidden="true" />}
          </div>
        </div>
      </div>
      <div className={styles.jewelShadow} aria-hidden="true" />
      <figcaption className={styles.jewelCaption}>
        <span className={styles.captionLine} aria-hidden="true" />
        <span>
          The leaf motif<span className={styles.captionDetail}>Nature, rendered in detail</span>
        </span>
        <span className={styles.edition}>01 / The Kodagu edit</span>
      </figcaption>
    </figure>
  );
}
