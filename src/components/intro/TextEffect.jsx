import { motion, useReducedMotion } from "motion/react";

// Base stagger (seconds) between segments, divided by speedReveal
const STAGGER = { char: 0.03, word: 0.05 };
// Base duration (seconds) of one segment, divided by speedSegment
const SEGMENT_DURATION = 0.3;

const PRESETS = {
  "fade-in-blur": {
    hidden: { opacity: 0, filter: "blur(12px)" },
    visible: { opacity: 1, filter: "blur(0px)" },
  },
  fade: {
    hidden: { opacity: 0 },
    visible: { opacity: 1 },
  },
  blur: {
    hidden: { filter: "blur(12px)" },
    visible: { filter: "blur(0px)" },
  },
};

/**
 * Minimal JSX re-creation of the Motion Primitives <TextEffect />.
 * Props: children (string), per ("char" | "word"), preset, speedReveal,
 * speedSegment, delay (seconds), as (tag name), className.
 */
export default function TextEffect({
  children,
  per = "char",
  as = "div",
  preset = "fade-in-blur",
  speedReveal = 1,
  speedSegment = 1,
  delay = 0,
  className,
}) {
  const reduce = useReducedMotion();
  const MotionTag = motion[as] ?? motion.div;
  const text = String(children);
  const chosen = PRESETS[preset] ?? PRESETS["fade-in-blur"];

  const stagger = reduce ? 0 : STAGGER[per] / speedReveal;
  const duration = reduce ? 0.01 : SEGMENT_DURATION / speedSegment;

  const container = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: { staggerChildren: stagger, delayChildren: delay },
    },
  };

  const item = {
    hidden: chosen.hidden,
    visible: { ...chosen.visible, transition: { duration, ease: "easeOut" } },
  };

  // Keep words together so line breaks never split a word in the middle
  const words = text.split(" ");

  return (
    <MotionTag
      className={className}
      variants={container}
      initial="hidden"
      animate="visible"
      aria-label={text}
    >
      {words.map((word, wordIndex) => (
        <span
          key={`${word}-${wordIndex}`}
          aria-hidden="true"
          style={{ display: "inline-block", whiteSpace: "nowrap" }}
        >
          {per === "char" ? (
            word.split("").map((char, charIndex) => (
              <motion.span
                key={charIndex}
                variants={item}
                style={{ display: "inline-block" }}
              >
                {char}
              </motion.span>
            ))
          ) : (
            <motion.span variants={item} style={{ display: "inline-block" }}>
              {word}
            </motion.span>
          )}
          {wordIndex < words.length - 1 ? "\u00A0" : null}
        </span>
      ))}
    </MotionTag>
  );
}
