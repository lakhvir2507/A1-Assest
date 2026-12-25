"use client";

import { useEffect, useRef } from "react";

/**
 * Decorative, non-interactive scene: the panoramic neighborhood artwork plus
 * purely atmospheric CSS/SVG effects layered on top (stars, shooting stars,
 * golden motes/fireflies, steam, halo glows, window flicker, sparkle glints,
 * bulb chase, cloud billow, mint aurora).
 *
 * Structure:
 *  .scene-art-wrap  -> Full-viewport container that clips only horizontal
 *                      overflow on narrow screens (never slices the top).
 *                      Contains softly masked side/bottom cloud extensions.
 *  .scene-art-inner -> Height-driven box locked to the real PNG ratio
 *                      (1983x793 = 2.5/1), bottom-centered. All anchored
 *                      effects (steam, halos, windows, glints, bulbs,
 *                      fireflies) live inside .scene-effects with % coords
 *                      relative to this exact PNG frame.
 *
 * Everything here is aria-hidden and pointer-events: none, and all randomness
 * is pre-seeded (not Math.random at render time) to avoid hydration mismatch.
 */

type Star = { top: number; left: number; size: number; dur: number; delay: number; mint?: boolean };

const STARS: Star[] = [
  { top: 6, left: 4, size: 1.4, dur: 3.2, delay: -0.4 },
  { top: 12, left: 9, size: 1, dur: 4.1, delay: -2.1 },
  { top: 18, left: 3, size: 1.6, dur: 2.6, delay: -1 },
  { top: 9, left: 14, size: 1.2, dur: 5, delay: -3.4, mint: true },
  { top: 22, left: 7, size: 1, dur: 3.8, delay: -0.9 },
  { top: 15, left: 18, size: 1.4, dur: 4.6, delay: -2.8 },
  { top: 5, left: 22, size: 1, dur: 3.1, delay: -1.6 },
  { top: 28, left: 11, size: 1.6, dur: 5.4, delay: -4 },
  { top: 10, left: 86, size: 1.3, dur: 3.5, delay: -0.6 },
  { top: 17, left: 91, size: 1, dur: 4.2, delay: -2.3, mint: true },
  { top: 7, left: 95, size: 1.5, dur: 2.9, delay: -1.2 },
  { top: 24, left: 88, size: 1.1, dur: 4.8, delay: -3.1 },
  { top: 13, left: 80, size: 1, dur: 3.6, delay: -0.3 },
  { top: 20, left: 83, size: 1.4, dur: 5.1, delay: -2.6 },
  { top: 4, left: 78, size: 1.2, dur: 3.3, delay: -1.8 },
  { top: 30, left: 93, size: 1.6, dur: 4.4, delay: -3.7 },
  { top: 2, left: 10, size: 1, dur: 2.7, delay: -0.8 },
  { top: 34, left: 15, size: 1.3, dur: 4.9, delay: -2.4 },
  { top: 1, left: 90, size: 1.1, dur: 3.9, delay: -1.4 },
  { top: 33, left: 85, size: 1.5, dur: 5.3, delay: -3.9, mint: true },
  { top: 8, left: 2, size: 1, dur: 3, delay: -0.5 },
  { top: 16, left: 97, size: 1.3, dur: 4.3, delay: -2.9 },
  { top: 26, left: 5, size: 1.1, dur: 5.6, delay: -1.1 },
  { top: 3, left: 65, size: 1, dur: 3.4, delay: -0.2 },
  { top: 6, left: 35, size: 1, dur: 4, delay: -1.7 },
  { top: 38, left: 1, size: 1.4, dur: 4.7, delay: -2.2 },
  { top: 36, left: 97, size: 1.2, dur: 3.9, delay: -1.3 },
  { top: 11, left: 6, size: 1, dur: 5.2, delay: -0.7, mint: true },
  { top: 14, left: 94, size: 1.3, dur: 4.5, delay: -3.6 },
  { top: 2, left: 45, size: 1, dur: 3.3, delay: -0.9 },
  { top: 5, left: 55, size: 1.1, dur: 4, delay: -2.5 },
  { top: 21, left: 12, size: 1, dur: 3.7, delay: -1.9 },
  { top: 19, left: 89, size: 1.5, dur: 5, delay: -2.1 },
  { top: 27, left: 96, size: 1, dur: 4.4, delay: -0.6 },
  { top: 31, left: 4, size: 1.3, dur: 4.8, delay: -3.3, mint: true },
  { top: 9, left: 73, size: 1, dur: 3.5, delay: -1.5 },
  { top: 7, left: 27, size: 1.1, dur: 4.1, delay: -2.7 },
  { top: 23, left: 20, size: 1, dur: 5.3, delay: -0.4 },
  { top: 25, left: 79, size: 1.2, dur: 3.9, delay: -1.1 },
  { top: 1, left: 60, size: 1, dur: 4.6, delay: -2.8 },
  { top: 3, left: 30, size: 1.1, dur: 3.2, delay: -1.6 },
  { top: 13, left: 40, size: 1, dur: 5.1, delay: -0.3, mint: true },
  { top: 17, left: 60, size: 1, dur: 4.3, delay: -2.4 },
  { top: 29, left: 24, size: 1.3, dur: 3.8, delay: -1.8 },
  { top: 32, left: 8, size: 1, dur: 4.9, delay: -3.1 },
  { top: 15, left: 72, size: 1.2, dur: 3.6, delay: -0.8 },
  { top: 20, left: 95, size: 1, dur: 4.2, delay: -2.6 },
  { top: 4, left: 17, size: 1.1, dur: 5.4, delay: -1.2 },
  { top: 35, left: 90, size: 1, dur: 3.4, delay: -2.9, mint: true },
  { top: 10, left: 50, size: 1, dur: 4.7, delay: -0.5 },
  { top: 24, left: 68, size: 1.2, dur: 3.9, delay: -1.7 },
];

type Mote = { left: number; delay: number; dur: number; dx: number; dy: number; bottom: number };

const MOTES: Mote[] = [
  { left: 21, delay: -1.0, dur: 6.5, dx: 6, dy: -85, bottom: 22 },
  { left: 28, delay: -3.2, dur: 7.2, dx: -7, dy: -80, bottom: 26 },
  { left: 36, delay: -5.0, dur: 5.8, dx: 4, dy: -95, bottom: 30 },
  { left: 44, delay: -2.6, dur: 6.3, dx: -5, dy: -90, bottom: 28 },
  { left: 50, delay: -1.9, dur: 5.9, dx: -6, dy: -100, bottom: 32 },
  { left: 56, delay: -3.6, dur: 7.6, dx: 5, dy: -85, bottom: 28 },
  { left: 63, delay: -2.1, dur: 6.9, dx: -5, dy: -90, bottom: 26 },
  { left: 72, delay: -4.4, dur: 8.1, dx: 7, dy: -75, bottom: 24 },
  { left: 79, delay: -0.8, dur: 6.1, dx: -4, dy: -95, bottom: 22 },
];

type Bulb = { left: number; bottom: number; delay: number };

// Hanging string-light bulbs following the two drooping catenary strings
// between the salon→café (left) and café→bakery (right).
const BULBS: Bulb[] = [
  { left: 34.2, bottom: 52.0, delay: 0.0 },
  { left: 35.1, bottom: 50.6, delay: 0.28 },
  { left: 36.1, bottom: 49.9, delay: 0.56 },
  { left: 37.1, bottom: 50.5, delay: 0.84 },
  { left: 38.0, bottom: 51.8, delay: 1.12 },
  { left: 61.6, bottom: 51.8, delay: 1.65 },
  { left: 62.6, bottom: 50.5, delay: 1.93 },
  { left: 63.6, bottom: 49.9, delay: 2.21 },
  { left: 64.6, bottom: 50.6, delay: 2.49 },
  { left: 65.5, bottom: 52.0, delay: 2.77 },
];

export default function Scene() {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Pause decorative animation work when the tab is hidden.
    const el = rootRef.current;
    if (!el) return;
    const handleVisibility = () => {
      const state = document.hidden ? "paused" : "running";
      el.style.animationPlayState = state;
      el.querySelectorAll<HTMLElement>("*").forEach((node) => {
        node.style.animationPlayState = state;
      });
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
  }, []);

  return (
    <div className="scene" aria-hidden="true" ref={rootRef}>
      <div className="mint-wisp m1" />
      <div className="mint-wisp m2" />

      {STARS.map((s, i) => (
        <span
          key={i}
          className={`star${s.mint ? " mint" : ""}`}
          style={{
            top: `${s.top}%`,
            left: `${s.left}%`,
            width: s.size,
            height: s.size,
            animationDuration: `${s.dur}s`,
            animationDelay: `${s.delay}s`,
          }}
        />
      ))}

      <span className="shooting-star" style={{ top: "12%", left: "70%" }} />
      <span className="shooting-star s2" style={{ top: "20%", left: "22%" }} />
      <span className="shooting-star s3" style={{ top: "8%", left: "48%" }} />

      {/* Full-viewport artwork wrapper: never slices the top of the PNG. */}
      <div className="scene-art-wrap">
        {/* Softly masked violet/lavender cloud extensions for wide displays */}
        <div className="cloud-ext left" />
        <div className="cloud-ext right" />
        <div className="cloud-ext-inner left" />
        <div className="cloud-ext-inner right" />

        {/* Height-driven, aspect-locked (2.5:1) artwork frame centered at bottom */}
        <div className="scene-art-inner">
          <div className="scene-art-img-wrap">
            <img
              className="scene-art"
              src="/images/hero-neighborhood.png"
              alt=""
              draggable={false}
            />
          </div>

          {/* Top fade sits ABOVE the artwork image (z-index: 2) */}
          <div className="scene-top-fade" />

          {/* Anchored effects layer (z-index: 3), all % relative to PNG frame */}
          <div className="scene-effects">
            {/* Golden fireflies drifting up near the storefronts */}
            {MOTES.map((m, i) => (
              <span
                key={i}
                className="mote"
                style={
                  {
                    left: `${m.left}%`,
                    bottom: `${m.bottom}%`,
                    animationDuration: `${m.dur}s`,
                    animationDelay: `${m.delay}s`,
                    "--dx": `${m.dx}px`,
                    "--dy": `${m.dy}px`,
                  } as React.CSSProperties
                }
              />
            ))}

            {/* Steam rising directly above the central rooftop coffee cup */}
            <svg
              className="steam"
              style={{ left: "49.4%", bottom: "80%", width: "2.4%", height: "13%" }}
              viewBox="0 0 40 70"
            >
              <path d="M20 68 C 10 54, 28 46, 18 32 C 10 20, 26 12, 18 2" />
            </svg>
            <svg
              className="steam s2"
              style={{ left: "50.5%", bottom: "81%", width: "1.9%", height: "11%" }}
              viewBox="0 0 30 60"
            >
              <path d="M14 58 C 4 46, 22 38, 12 26 C 4 16, 20 10, 14 2" />
            </svg>
            <svg
              className="steam s3"
              style={{ left: "50.0%", bottom: "82%", width: "1.6%", height: "9.5%" }}
              viewBox="0 0 24 50"
            >
              <path d="M12 48 C 4 38, 18 30, 10 20 C 4 12, 16 8, 10 2" />
            </svg>

            {/* Breathing golden halos over scissors sign, coffee cup, croissant sign, and street lamps */}
            <span className="halo" style={{ left: "28.5%", bottom: "56%", width: "4.6%", height: "11.5%" }} />
            <span className="halo" style={{ left: "50%", bottom: "77%", width: "6.4%", height: "16%", animationDelay: "-1.4s" }} />
            <span className="halo" style={{ left: "73.5%", bottom: "56%", width: "4.8%", height: "12%", animationDelay: "-2.6s" }} />
            <span className="halo" style={{ left: "18.5%", bottom: "43%", width: "2.8%", height: "7%", animationDelay: "-0.6s" }} />
            <span className="halo" style={{ left: "83%", bottom: "43%", width: "2.8%", height: "7%", animationDelay: "-3.1s" }} />

            {/* Subtle warm window-light flicker aligned to upper & lower shop windows */}
            <span className="window-glow" style={{ left: "44.5%", bottom: "61%", width: "5.2%", height: "9%", animationDelay: "-0.5s" }} />
            <span className="window-glow" style={{ left: "54.5%", bottom: "61%", width: "5.2%", height: "9%", animationDelay: "-1.9s" }} />
            <span className="window-glow" style={{ left: "43.5%", bottom: "28%", width: "5.8%", height: "12%", animationDelay: "-1.2s" }} />
            <span className="window-glow" style={{ left: "55.5%", bottom: "28%", width: "5.8%", height: "12%", animationDelay: "-2.8s" }} />
            <span className="window-glow" style={{ left: "26%", bottom: "27%", width: "4.8%", height: "11%", animationDelay: "-2.2s" }} />
            <span className="window-glow" style={{ left: "75.5%", bottom: "27%", width: "5%", height: "11%", animationDelay: "-0.9s" }} />

            {/* Four-point sparkle glints around signs, windows and lamps */}
            <svg className="glint" style={{ left: "29.5%", bottom: "59%", animationDelay: "-1s" }} viewBox="0 0 10 10">
              <path d="M5 0 L6 4 L10 5 L6 6 L5 10 L4 6 L0 5 L4 4 Z" fill="#fff3d6" />
            </svg>
            <svg className="glint" style={{ left: "51.8%", bottom: "80%", animationDelay: "-2.1s" }} viewBox="0 0 10 10">
              <path d="M5 0 L6 4 L10 5 L6 6 L5 10 L4 6 L0 5 L4 4 Z" fill="#fff3d6" />
            </svg>
            <svg className="glint" style={{ left: "72.5%", bottom: "59%", animationDelay: "-2.8s" }} viewBox="0 0 10 10">
              <path d="M5 0 L6 4 L10 5 L6 6 L5 10 L4 6 L0 5 L4 4 Z" fill="#fff3d6" />
            </svg>
            <svg className="glint" style={{ left: "18.5%", bottom: "45%", animationDelay: "-3.4s" }} viewBox="0 0 10 10">
              <path d="M5 0 L6 4 L10 5 L6 6 L5 10 L4 6 L0 5 L4 4 Z" fill="#ffe3b0" />
            </svg>
            <svg className="glint" style={{ left: "83%", bottom: "45%", animationDelay: "-0.9s" }} viewBox="0 0 10 10">
              <path d="M5 0 L6 4 L10 5 L6 6 L5 10 L4 6 L0 5 L4 4 Z" fill="#ffe3b0" />
            </svg>

            {/* Sequential golden chase along both hanging string-light arcs */}
            {BULBS.map((b, i) => (
              <span
                key={i}
                className="bulb"
                style={{
                  left: `${b.left}%`,
                  bottom: `${b.bottom}%`,
                  animationDelay: `${b.delay}s`,
                }}
              />
            ))}
          </div>
        </div>

        {/* Soft edge and bottom cloud accents */}
        <div className="cloud-edge left" />
        <div className="cloud-edge right" />
        <div className="cloud-bottom" />
      </div>
    </div>
  );
}
