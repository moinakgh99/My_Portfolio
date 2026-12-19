import { useRef } from "react";
import {
  motion as Motion,
  useAnimationFrame,
  useMotionTemplate,
  useMotionValue,
  useTransform,
} from "motion/react";
import "./MovingBorderButton.css";

/* Glow that travels around the button outline (Aceternity "MovingBorder") */
function MovingBorder({ children, duration = 3000, rx, ry }) {
  const pathRef = useRef(null);
  const progress = useMotionValue(0);

  useAnimationFrame((time) => {
    const length = pathRef.current?.getTotalLength();
    if (length) {
      const pxPerMillisecond = length / duration;
      progress.set((time * pxPerMillisecond) % length);
    }
  });

  const x = useTransform(
    progress,
    (value) => pathRef.current?.getPointAtLength(value).x ?? 0,
  );
  const y = useTransform(
    progress,
    (value) => pathRef.current?.getPointAtLength(value).y ?? 0,
  );
  const transform = useMotionTemplate`translateX(${x}px) translateY(${y}px) translateX(-50%) translateY(-50%)`;

  return (
    <>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        preserveAspectRatio="none"
        className="mb-svg"
        width="100%"
        height="100%"
        aria-hidden="true"
      >
        <rect
          fill="none"
          width="100%"
          height="100%"
          rx={rx}
          ry={ry}
          ref={pathRef}
        />
      </svg>
      <Motion.div className="mb-glow-wrap" style={{ transform }}>
        {children}
      </Motion.div>
    </>
  );
}

export default function MovingBorderButton({
  children,
  radius = 29, // px; equals half of the 56px button height => pill shape
  duration = 3000,
  className = "",
  ...props
}) {
  const inner = radius * 0.96;
  return (
    <button
      type="button"
      className={["mb-btn", className].filter(Boolean).join(" ")}
      style={{ borderRadius: radius }}
      {...props}
    >
      <div className="mb-track" style={{ borderRadius: inner }}>
        <MovingBorder duration={duration} rx={inner} ry={inner}>
          <div className="mb-glow" />
        </MovingBorder>
      </div>
      <div className="mb-inner" style={{ borderRadius: inner }}>
        {children}
      </div>
    </button>
  );
}
