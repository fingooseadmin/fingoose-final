"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { gooseArt } from "./cards";

export const GAME_ASSETS = [
  "/assets/card-game/card-back.webp",
  "/assets/card-game/table.webp",
  "/assets/card-game/goose-strut.webp",
  ...gooseArt
];

const LOADING_TIPS = [
  "Shuffling the deck…",
  "Polishing golden eggs…",
  "Teaching geese about compound interest…",
  "Counting nest eggs…",
  "Ironing the goose's tie…"
];

/* Fullscreen with a CSS fallback for browsers (iPhone Safari) that can't
   put an element fullscreen. */
export function useFullscreen(ref) {
  const [mode, setMode] = useState(null); // null | "native" | "fake"

  useEffect(() => {
    const onChange = () => {
      const el = document.fullscreenElement || document.webkitFullscreenElement;
      setMode((current) => (el && el === ref.current ? "native" : current === "native" ? null : current));
    };
    document.addEventListener("fullscreenchange", onChange);
    document.addEventListener("webkitfullscreenchange", onChange);
    return () => {
      document.removeEventListener("fullscreenchange", onChange);
      document.removeEventListener("webkitfullscreenchange", onChange);
    };
  }, [ref]);

  // Lock page scroll and allow Escape while in the CSS fallback.
  useEffect(() => {
    if (mode !== "fake") return undefined;
    const { overflow } = document.documentElement.style;
    document.documentElement.style.overflow = "hidden";
    const onKey = (event) => { if (event.key === "Escape") setMode(null); };
    window.addEventListener("keydown", onKey);
    return () => {
      document.documentElement.style.overflow = overflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [mode]);

  const toggle = useCallback(async () => {
    const el = ref.current;
    if (!el) return;
    if (mode === "native") {
      (document.exitFullscreen || document.webkitExitFullscreen)?.call(document);
      return;
    }
    if (mode === "fake") {
      setMode(null);
      return;
    }
    const request = el.requestFullscreen || el.webkitRequestFullscreen;
    if (request) {
      try {
        await request.call(el, { navigationUI: "hide" });
        return;
      } catch {
        // Fall through to the CSS version.
      }
    }
    setMode("fake");
  }, [mode, ref]);

  return { isFullscreen: Boolean(mode), mode, toggle };
}

export function LoadingScreen({ onDone }) {
  const [progress, setProgress] = useState(0);
  const [tip, setTip] = useState(0);
  const [visible, setVisible] = useState(false);
  const doneRef = useRef(false);
  const boxRef = useRef(null);

  // Start the load when the game scrolls into view, so players actually see it.
  useEffect(() => {
    const el = boxRef.current;
    if (!el || !("IntersectionObserver" in window)) {
      setVisible(true);
      return undefined;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setVisible(true);
        observer.disconnect();
      }
    }, { threshold: 0.35 });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!visible) return undefined;
    let loaded = 0;
    let cancelled = false;
    const started = performance.now();
    const minTime = 1400;
    const finish = () => {
      if (cancelled || doneRef.current) return;
      const wait = Math.max(0, minTime - (performance.now() - started));
      setTimeout(() => {
        if (cancelled || doneRef.current) return;
        doneRef.current = true;
        onDone();
      }, wait + 250);
    };
    GAME_ASSETS.forEach((src) => {
      const img = new Image();
      const settle = () => {
        loaded += 1;
        if (!cancelled) setProgress(loaded / GAME_ASSETS.length);
        if (loaded === GAME_ASSETS.length) finish();
      };
      img.onload = settle;
      img.onerror = settle;
      img.src = src;
    });
    const tips = setInterval(() => setTip((t) => (t + 1) % LOADING_TIPS.length), 700);
    // Never get stuck on a slow network.
    const failsafe = setTimeout(() => { setProgress(1); finish(); }, 6000);
    return () => {
      cancelled = true;
      clearInterval(tips);
      clearTimeout(failsafe);
    };
  }, [onDone, visible]);

  const pct = Math.round(progress * 100);
  return (
    <div className="ge-loading" role="status" aria-live="polite" ref={boxRef}>
      <div className="ge-loading-egg" aria-hidden="true">
        <span className="ge-loading-shell" />
        <span className="ge-loading-crack" />
      </div>
      <p className="ge-loading-title">Golden Egg Showdown</p>
      <div className="ge-loading-bar" aria-hidden="true">
        <span style={{ width: `${pct}%` }} />
        <img src="/assets/card-game/goose-strut.webp" alt="" width={40} height={40} style={{ left: `${pct}%` }} />
      </div>
      <p className="ge-loading-tip">{pct < 100 ? LOADING_TIPS[tip] : "Ready!"} <span>{pct}%</span></p>
    </div>
  );
}

export function TitleScreen({ onPlay, onRules, onFullscreen, isFullscreen, muted, onMute, onHonk, musicOn, onMusic }) {
  const [squish, setSquish] = useState(0);
  useEffect(() => {
    const onKey = (event) => {
      if (event.target.closest("input, select, textarea, button, a")) return;
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        onPlay();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onPlay]);

  return (
    <div className="ge-title-screen">
      <div className="ge-title-sky" aria-hidden="true">
        {Array.from({ length: 9 }, (_, i) => (
          <span
            key={i}
            className={`ge-floater ge-floater-${i % 3}`}
            style={{ "--i": i, left: `${4 + i * 11}%`, top: `${8 + ((i * 37) % 70)}%` }}
          >
            {["🥚", "🃏", "🪙"][i % 3]}
          </span>
        ))}
      </div>

      <div className="ge-title-cards" aria-hidden="true">
        <img src="/assets/card-game/card-back.webp" alt="" width={480} height={736} />
        <img src="/assets/card-game/card-back.webp" alt="" width={480} height={736} />
        <img src="/assets/card-game/card-back.webp" alt="" width={480} height={736} />
      </div>

      <h3 className="ge-logo">
        <span className="ge-logo-small">FinGoose</span>
        <span className="ge-logo-big" aria-label="Golden Egg Showdown">
          {"GOLDEN EGG".split("").map((ch, i) => (
            <span key={i} style={{ "--i": i }} aria-hidden="true">{ch === " " ? "\u00a0" : ch}</span>
          ))}
        </span>
        <span className="ge-logo-sub">SHOWDOWN</span>
      </h3>

      <button
        type="button"
        className="ge-goose-btn ge-title-goose-btn"
        aria-label="Honk!"
        onClick={() => { setSquish((n) => n + 1); onHonk(); }}
      >
        <img key={squish} className={`ge-title-goose${squish ? " is-squish" : ""}`} src="/assets/card-game/goose-strut.webp" alt="" width={220} height={220} />
        {squish ? <span key={`h${squish}`} className="ge-honk-bubble" aria-hidden="true">HONK!</span> : null}
      </button>

      <div className="ge-title-actions">
        <button type="button" className="ge-play-btn" onClick={onPlay}>
          ▶ PLAY
        </button>
        <div className="ge-title-row">
          <button type="button" className="ge-btn ge-btn-small" onClick={onRules}>How to play</button>
          <button type="button" className="ge-btn ge-btn-small" onClick={onFullscreen}>
            {isFullscreen ? "Exit fullscreen" : "⛶ Fullscreen"}
          </button>
          <button type="button" className="ge-btn ge-btn-small" onClick={onMute} aria-pressed={!muted}>
            {muted ? "🔇 Sound off" : "🔊 Sound on"}
          </button>
          <button type="button" className="ge-btn ge-btn-small" onClick={onMusic} aria-pressed={musicOn}>
            {musicOn ? "🎵 Music on" : "🎵 Music off"}
          </button>
        </div>
      </div>
      <p className="ge-press-start">Press Enter or tap PLAY · tap the goose to honk</p>
    </div>
  );
}

export function RulesPanel({ onClose }) {
  const closeRef = useRef(null);
  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (event) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="ge-rules-overlay" onClick={onClose}>
      <div className="ge-rules-panel" role="dialog" aria-modal="true" aria-label="How to play" onClick={(e) => e.stopPropagation()}>
        <h3>How to play</h3>
        <ol>
          <li><span>🃏</span> Take turns drawing from the deck.</li>
          <li><span>🥚</span> Right answer: +10 to 15 points, plus the explanation.</li>
          <li><span>🪿</span> Wrong answer: −5 points and a Silly Goose dare.</li>
          <li><span>✨</span> Golden Eggs (1 in 9): bonuses, steals, shields, double points, skips.</li>
          <li><span>🏆</span> First to the target score wins. Out of rounds? Highest score wins.</li>
        </ol>
        <p className="ge-hint">Keys: Space to draw, 1–4 or A–D to answer.</p>
        <button ref={closeRef} type="button" className="ge-btn ge-btn-primary" onClick={onClose}>Got it</button>
      </div>
    </div>
  );
}
