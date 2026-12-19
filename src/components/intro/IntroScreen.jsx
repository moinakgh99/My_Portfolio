// import { useCallback, useEffect, useState } from "react";
// import { ArrowRight } from "lucide-react";
// import AeroShards from "./AeroShards";
// import TextEffect from "./TextEffect";
// import MovingBorderButton from "./MovingBorderButton";
// import "./IntroScreen.css";

// const EXIT_MS = 1000;

// const supportsWebGPU = () =>
//   typeof navigator !== "undefined" && "gpu" in navigator;
// const prefersReducedMotion = () =>
//   typeof window !== "undefined" &&
//   (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false);

// export default function IntroScreen({ onComplete }) {
//   const [phase, setPhase] = useState("intro"); // "intro" | "exiting" | "done"
//   const [gpuFailed, setGpuFailed] = useState(() => !supportsWebGPU());
//   // Fewer shards on small screens for better performance (read once on mount)
//   const [shardCount] = useState(() => (window.innerWidth < 768 ? 650 : 1300));

//   const finished = phase === "done";

//   // Lock page scroll while the intro is visible (html is the scroll container here)
//   useEffect(() => {
//     if (finished) return undefined;
//     const root = document.documentElement;
//     const previous = root.style.overflow;
//     root.style.overflow = "hidden";
//     return () => {
//       root.style.overflow = previous;
//     };
//   }, [finished]);

//   // After the exit animation, unmount everything (this also disposes the GPU resources)
//   useEffect(() => {
//     if (phase !== "exiting") return undefined;
//     const timer = setTimeout(
//       () => setPhase("done"),
//       prefersReducedMotion() ? 200 : EXIT_MS,
//     );
//     return () => clearTimeout(timer);
//   }, [phase]);

//   useEffect(() => {
//     if (finished) onComplete?.();
//   }, [finished, onComplete]);

//   const handleEnter = useCallback(() => {
//     setPhase((current) => (current === "intro" ? "exiting" : current));
//   }, []);

//   const handleGpuError = useCallback((error) => {
//     console.error("[AeroShards] failed:", error);
//     setGpuFailed(true);
//   }, []);

//   if (finished) return null;

//   return (
//     <div
//       className={`intro-screen${phase === "exiting" ? " is-exiting" : ""}`}
//       role="dialog"
//       aria-modal="true"
//       aria-label="Portfolio introduction"
//     >
//       <div className="intro-bg">
//         {gpuFailed ? (
//           <div className="intro-fallback" />
//         ) : (
//           <AeroShards
//             shardColor="#896ABD"
//             accentColor="#A855F7"
//             placement="full"
//             material="glass"
//             markers="plus"
//             count={shardCount}
//             depthOfField={0.75}
//             vignette={0.3}
//             glow={0.35}
//             grain={0.06}
//             dpr={1.5}
//             mouseInteraction
//             pulseOnClick
//             holdToGather
//             intro
//             onError={handleGpuError}
//           />
//         )}
//       </div>

//       {/* HUD frame: corner brackets + top bar */}
//       <div className="intro-hud" aria-hidden="true">
//         <span className="intro-corner intro-corner--tl" />
//         <span className="intro-corner intro-corner--tr" />
//         <span className="intro-corner intro-corner--bl" />
//         <span className="intro-corner intro-corner--br" />
//         <div className="intro-top">
//           <span>MG</span>
//           <span>PORTFOLIO — 2026</span>
//         </div>
//       </div>

//       <div className="intro-content">
//         <p className="intro-eyebrow">
//           <span className="intro-eyebrow-dot" />
//           WELCOME TO MY PORTFOLIO
//         </p>

//         <h1 className="intro-name" aria-label="Moinak Ghosh">
//           <TextEffect
//             as="div"
//             per="char"
//             preset="fade-in-blur"
//             speedReveal={1.1}
//             speedSegment={0.3}
//             delay={0.5}
//             className="intro-title intro-title--first"
//           >
//             MOINAK
//           </TextEffect>
//           <TextEffect
//             as="div"
//             per="char"
//             preset="fade-in-blur"
//             speedReveal={1.1}
//             speedSegment={0.3}
//             delay={0.9}
//             className="intro-title intro-title--last"
//           >
//             GHOSH
//           </TextEffect>
//         </h1>

//         <span className="intro-rule" aria-hidden="true" />

//         <p className="intro-subtitle">
//           Software Developer <span className="intro-sep">|</span> MERN Enthusiast
//         </p>

//         <div className="intro-action">
//           <MovingBorderButton
//             onClick={handleEnter}
//             aria-label="Enter portfolio"
//           >
//             ENTER PORTFOLIO
//             <ArrowRight size={16} className="mb-arrow" aria-hidden="true" />
//           </MovingBorderButton>
//         </div>
//       </div>

//       <p className="intro-hint" aria-hidden="true">
//         Move your cursor · click &amp; hold to gather the shards
//       </p>
//     </div>
//   );
// }

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import AeroShards from "./AeroShards";
import TextEffect from "./TextEffect";
import MovingBorderButton from "./MovingBorderButton";
import "./IntroScreen.css";

const REVEAL_MS = 1500; // length of the "cut open" reveal
const FEATHER = 90; // px, must match the mask feather in IntroScreen.css
const easeInOutCubic = (t) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

const supportsWebGPU = () =>
  typeof navigator !== "undefined" && "gpu" in navigator;
const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false);

export default function IntroScreen({ onComplete }) {
  const [phase, setPhase] = useState("intro"); // "intro" | "exiting" | "done"
  const [gpuFailed, setGpuFailed] = useState(() => !supportsWebGPU());
  // Fewer shards on small screens for better performance (read once on mount)
  const [shardCount] = useState(() => (window.innerWidth < 768 ? 650 : 1300));

  const rootRef = useRef(null);
  const origin = useRef({ x: 0, y: 0 });

  const finished = phase === "done";

  // Lock page scroll while the intro is visible (html is the scroll container here)
  useEffect(() => {
    if (finished) return undefined;
    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = previous;
    };
  }, [finished]);

  // ENTER: grow a circular "hole" from the button until the whole intro is gone
  useEffect(() => {
    if (phase !== "exiting") return undefined;
    const root = rootRef.current;
    if (!root || prefersReducedMotion()) {
      const timer = setTimeout(() => setPhase("done"), 250);
      return () => clearTimeout(timer);
    }

    const html = document.documentElement;
    html.classList.add("intro-revealing"); // portfolio entrance animation (CSS)

    const { x, y } = origin.current;
    const maxR =
      Math.hypot(
        Math.max(x, window.innerWidth - x),
        Math.max(y, window.innerHeight - y),
      ) +
      FEATHER +
      50;

    let raf = 0;
    let start = 0;
    const step = (now) => {
      if (!start) start = now;
      const t = Math.min((now - start) / REVEAL_MS, 1);
      root.style.setProperty("--r", `${easeInOutCubic(t) * maxR}px`);
      root.style.setProperty("--ro", String(1 - t * t));
      if (t < 1) raf = requestAnimationFrame(step);
      else setPhase("done");
    };
    raf = requestAnimationFrame(step);

    return () => {
      cancelAnimationFrame(raf);
      // let the portfolio entrance finish before removing the helper class
      setTimeout(() => html.classList.remove("intro-revealing"), 1800);
    };
  }, [phase]);

  useEffect(() => {
    if (finished) onComplete?.();
  }, [finished, onComplete]);

  const handleEnter = useCallback((event) => {
    const rect = event.currentTarget.getBoundingClientRect();
    origin.current = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    };
    rootRef.current?.style.setProperty("--x", `${origin.current.x}px`);
    rootRef.current?.style.setProperty("--y", `${origin.current.y}px`);
    setPhase((current) => (current === "intro" ? "exiting" : current));
  }, []);

  const handleGpuError = useCallback((error) => {
    console.error("[AeroShards] failed:", error);
    setGpuFailed(true);
  }, []);

  if (finished) return null;

  const exiting = phase === "exiting";

  return (
    <div className="intro-root" ref={rootRef}>
      <div
        className={`intro-screen${exiting ? " is-exiting" : ""}${
          exiting && prefersReducedMotion() ? " is-reduced" : ""
        }`}
        role="dialog"
        aria-modal="true"
        aria-label="Portfolio introduction"
      >
        <div className="intro-bg">
          {gpuFailed ? (
            <div className="intro-fallback" />
          ) : (
            <AeroShards
              shardColor="#896ABD"
              accentColor="#A855F7"
              placement="full"
              material="glass"
              markers="plus"
              count={shardCount}
              depthOfField={0.75}
              vignette={0.3}
              glow={0.35}
              grain={0.06}
              dpr={1.5}
              mouseInteraction
              pulseOnClick
              holdToGather
              intro
              onError={handleGpuError}
            />
          )}
        </div>

        {/* HUD frame: corner brackets + top bar */}
        <div className="intro-hud" aria-hidden="true">
          <span className="intro-corner intro-corner--tl" />
          <span className="intro-corner intro-corner--tr" />
          <span className="intro-corner intro-corner--bl" />
          <span className="intro-corner intro-corner--br" />
          <div className="intro-top">
            <span>MG</span>
            <span>PORTFOLIO — 2026</span>
          </div>
        </div>

        <div className="intro-content">
          <p className="intro-eyebrow">
            <span className="intro-eyebrow-dot" />
            WELCOME TO MY PORTFOLIO
          </p>

          <h1 className="intro-name" aria-label="Moinak Ghosh">
            <TextEffect
              as="div"
              per="char"
              preset="fade-in-blur"
              speedReveal={1.1}
              speedSegment={0.3}
              delay={0.5}
              className="intro-title intro-title--first"
            >
              MOINAK
            </TextEffect>
            <TextEffect
              as="div"
              per="char"
              preset="fade-in-blur"
              speedReveal={1.1}
              speedSegment={0.3}
              delay={0.9}
              className="intro-title intro-title--last"
            >
              GHOSH
            </TextEffect>
          </h1>

          <span className="intro-rule" aria-hidden="true" />

          <p className="intro-subtitle">
            Developer <span className="intro-sep">|</span> AI &amp; ML
            Enthusiast
          </p>

          <div className="intro-action">
            <MovingBorderButton
              onClick={handleEnter}
              aria-label="Enter portfolio"
            >
              ENTER PORTFOLIO
              <ArrowRight size={16} className="mb-arrow" aria-hidden="true" />
            </MovingBorderButton>
          </div>
        </div>

        <p className="intro-hint" aria-hidden="true">
          Move your cursor · click &amp; hold to gather the shards
        </p>
      </div>

      {/* glowing ring that travels with the edge of the reveal */}
      <div className="intro-ring" aria-hidden="true" />
    </div>
  );
}