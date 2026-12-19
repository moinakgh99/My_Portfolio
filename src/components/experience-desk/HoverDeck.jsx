import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createSpringBank } from "../../utils/spring";
import ExperienceCard from "./ExperienceCard";
import { pad } from "./experienceData";

/*
  A hand of cards. Every card is the same portrait card, rotated about one
  shared pivot below the stack (where a hand would grip it), so only the
  top-left corner of each card shows until you reach for it.

  Which card you are "on" is decided by the ANGLE of the cursor around that
  pivot, not by what is under the cursor. That makes scrubbing across the
  fan smooth, and a card that has been pulled out never blocks its neighbours.
*/

/* ── Geometry (px, in the fan's own un-scaled coordinate space) ─── */
const CARD_W = 290;
const MIN_H = 440; // real card height is measured so nothing clips
const DROP = 150; // pivot sits this far below the cards' bottom edge
const STEP = 8.5; // degrees between neighbouring cards
const TOP = 110; // headroom above the fan (for the pulled card + sway)
const WRAP_W = 980;

/* ── Motion ────────────────────────────────────────────────────── */
const LIFT = 84; // px the pulled card slides out along its own axis
const SPREAD = 6; // deg the neighbours part by
const PULL_Z = 40;
const PULL_SCALE = 1.03;
const TILT_X = 4;
const TILT_Y = 5;

const PROPS = {
  ang: { value: 0, k: 170, c: 21 },
  lift: { value: 0, k: 260, c: 24 },
  up: { value: 0, k: 200, c: 24, eps: 0.002 }, // 0 = in the fan, 1 = pulled out
  s: { value: 1, k: 320, c: 26, eps: 0.002 },
  z: { value: 0, k: 260, c: 24 },
  rx: { value: 0, k: 220, c: 22 },
  ry: { value: 0, k: 220, c: 22 },
  dim: { value: 0, k: 200, c: 26, eps: 0.002 },
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/* a hand is never perfectly even */
const wobble = (i) => (((i * 37) % 7) - 3) * 0.12;

function paint(els, i, v) {
  const slot = els.slot[i];
  const card = els.card[i];
  if (!slot || !card) return;

  slot.style.transform = `rotate(${v.ang}deg) translateY(${-v.lift}px)`;
  slot.style.zIndex = v.up > 0.01 ? 10 + Math.round(v.up * 80) : i + 1;

  // the pulled card straightens in place: undo the fan angle about its centre
  card.style.transform =
    `perspective(1100px) translate3d(0, 0, ${v.z}px) ` +
    `rotateX(${v.rx}deg) rotateY(${v.ry}deg) ` +
    `rotateZ(${-v.ang * v.up}deg) scale(${v.s})`;
  card.style.setProperty("--lift", v.up.toFixed(3));
  card.style.setProperty("--dim", v.dim.toFixed(3));
}

function applyTargets(bank, { n, active, ready, snap }) {
  const hasActive = active !== null;
  const o = { snap };

  for (let i = 0; i < n; i++) {
    const isActive = i === active;
    const isReady = ready[i];
    const rest = (i - (n - 1) / 2) * STEP + wobble(i);

    // not dealt yet → the hand is still a closed deck
    let ang = isReady ? rest : wobble(i) * 0.5;
    if (isReady && hasActive && !isActive) {
      ang += Math.sign(i - active) * (SPREAD / Math.abs(i - active));
    }

    bank.set(i, "ang", ang, o);
    bank.set(i, "lift", isActive ? LIFT : 0, o);
    bank.set(i, "up", isActive ? 1 : 0, o);
    bank.set(i, "s", isActive ? PULL_SCALE : isReady ? 1 : 0.97, o);
    bank.set(i, "z", isActive ? PULL_Z : 0, o);
    bank.set(i, "dim", hasActive && !isActive ? 0.3 : 0, o);
    if (!isActive) {
      bank.set(i, "rx", 0, o);
      bank.set(i, "ry", 0, o);
    }
  }
}

function HoverDeck({ items, reduce, openIndex = null, onOpen }) {
  const n = items.length;

  const [hovered, setHovered] = useState(null);
  const [focused, setFocused] = useState(null);
  const [cardH, setCardH] = useState(MIN_H);
  const [scale, setScale] = useState(1);

  // the card whose details are open stays pulled out, then hover, then focus
  const active = openIndex ?? hovered ?? focused;

  const stageRef = useRef(null);
  const els = useRef({ slot: [], card: [], face: [], toggle: [] });
  const bankRef = useRef(null);
  const needSnap = useRef(true);
  const ready = useRef(items.map(() => false));
  const latest = useRef({ active: null, cardH: MIN_H, scale: 1 });
  const leaveTimer = useRef(0);

  const register = useCallback((key, i, el) => {
    els.current[key][i] = el;
  }, []);

  /* ── spring bank ─────────────────────────────────────────────── */
  useLayoutEffect(() => {
    const bank = createSpringBank({
      count: n,
      props: PROPS,
      render: (i, v) => paint(els.current, i, v),
    });
    bankRef.current = bank;
    needSnap.current = true;
    return () => {
      bank.destroy();
      bankRef.current = null;
    };
  }, [n]);

  useLayoutEffect(() => {
    bankRef.current?.setInstant(reduce);
  }, [reduce]);

  const apply = useCallback(
    (snap = false) => {
      const bank = bankRef.current;
      if (!bank) return;
      applyTargets(bank, { n, active: latest.current.active, ready: ready.current, snap });
    },
    [n],
  );

  useLayoutEffect(() => {
    latest.current = { active, cardH, scale };
    apply(needSnap.current);
    needSnap.current = false;

    // cards that are no longer active drop their parallax / shine offsets
    els.current.card.forEach((c, j) => {
      if (!c || j === active) return;
      c.style.setProperty("--px", "0");
      c.style.setProperty("--py", "0");
      c.style.setProperty("--mx", "50%");
      c.style.setProperty("--my", "0%");
    });
  }, [active, cardH, scale, apply]);

  /* ── card height = tallest face; scale = fit the stage ───────── */
  useLayoutEffect(() => {
    const faces = els.current.face.filter(Boolean);
    const measure = () => {
      const h = Math.max(MIN_H, ...faces.map((f) => Math.ceil(f.offsetHeight)));
      setCardH((prev) => (prev === h ? prev : h));
      const w = stageRef.current?.clientWidth || WRAP_W;
      setScale((prev) => {
        const s = Math.min(1, w / WRAP_W);
        return Math.abs(prev - s) < 0.001 ? prev : s;
      });
    };
    measure();
    const ro = new ResizeObserver(measure);
    faces.forEach((f) => ro.observe(f));
    if (stageRef.current) ro.observe(stageRef.current);
    return () => ro.disconnect();
  }, [items]);

  /* ── deal the cards out of the closed deck once on screen ────── */
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return undefined;
    const timers = [];

    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        items.forEach((_, i) => {
          const delay = reduce ? 0 : 150 + (n - 1 - i) * 70; // top card first
          timers.push(
            setTimeout(() => {
              ready.current[i] = true;
              apply();
            }, delay),
          );
        });
      },
      { threshold: 0.2 },
    );
    io.observe(el);

    return () => {
      io.disconnect();
      timers.forEach(clearTimeout);
    };
  }, [items, n, reduce, apply]);

  useEffect(() => () => clearTimeout(leaveTimer.current), []);

  /* ── which card is the cursor on? (angle around the pivot) ───── */
  const pick = useCallback(
    (clientX, clientY, current) => {
      const stage = stageRef.current;
      if (!stage) return null;
      const { cardH: H, scale: s } = latest.current;
      const r = stage.getBoundingClientRect();
      const ix = (clientX - (r.left + r.width / 2)) / s + WRAP_W / 2;
      const iy = (clientY - r.top) / s;
      const dx = ix - WRAP_W / 2;
      const dy = iy - (TOP + H + DROP);

      const radius = Math.hypot(dx, dy);
      if (radius < DROP + H * 0.2 || radius > H + DROP + LIFT + 40) return null;

      const angle = (Math.atan2(dx, -dy) * 180) / Math.PI;
      const first = -((n - 1) / 2) * STEP;
      const last = first + (n - 1) * STEP;
      if (angle < first - STEP * 0.6 || angle > last + STEP * 0.6) return null;

      // stay on the current card a little past its edge (no flicker)
      if (current !== null && Math.abs(angle - (first + current * STEP)) < STEP * 0.7) {
        return current;
      }
      return clamp(Math.round((angle - first) / STEP), 0, n - 1);
    },
    [n],
  );

  const cancelLeave = () => {
    clearTimeout(leaveTimer.current);
    leaveTimer.current = 0;
  };

  const onMove = (e) => {
    if (e.pointerType === "touch" || openIndex !== null) return;
    const idx = pick(e.clientX, e.clientY, latest.current.active);

    if (idx === null) {
      if (!leaveTimer.current) {
        leaveTimer.current = setTimeout(() => {
          leaveTimer.current = 0;
          setHovered(null);
        }, 140);
      }
      return;
    }
    cancelLeave();
    setHovered((h) => (h === idx ? h : idx));

    // tilt + parallax + shine, relative to the pulled card
    const card = els.current.card[idx];
    const bank = bankRef.current;
    if (!card || !bank) return;
    const r = card.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const nx = clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1);
    const ny = clamp(((e.clientY - r.top) / r.height) * 2 - 1, -1, 1);
    bank.set(idx, "ry", nx * TILT_Y);
    bank.set(idx, "rx", -ny * TILT_X);
    card.style.setProperty("--px", nx.toFixed(3));
    card.style.setProperty("--py", ny.toFixed(3));
    card.style.setProperty("--mx", `${((nx + 1) * 50).toFixed(1)}%`);
    card.style.setProperty("--my", `${((ny + 1) * 50).toFixed(1)}%`);
  };

  const onLeave = () => {
    cancelLeave();
    if (openIndex === null) setHovered(null);
  };

  // buttons inside the cards are keyboard-only; every click lands here
  const onClick = (e) => {
    const i = latest.current.active ?? pick(e.clientX, e.clientY, null);
    if (i !== null && i !== undefined) onOpen?.(i);
  };

  const toggleProps = (i) => ({
    ref: (el) => register("toggle", i, el),
    onFocus: (e) => {
      if (e.currentTarget.matches(":focus-visible")) setFocused(i);
    },
    onBlur: () => setFocused((f) => (f === i ? null : f)),
    onKeyDown: (e) => {
      const step =
        e.key === "ArrowRight" || e.key === "ArrowDown"
          ? 1
          : e.key === "ArrowLeft" || e.key === "ArrowUp"
            ? -1
            : 0;
      if (!step) return;
      e.preventDefault();
      els.current.toggle[(i + step + n) % n]?.focus();
    },
  });

  const wrapH = TOP + cardH + 16;
  const hint = active !== null ? "Click to open" : "Hover to explore";

  return (
    <>
      <div className="xp-meta" aria-hidden="true">
        <span className="xp-count">
          <b>{active !== null ? pad(active + 1) : "––"}</b> / {pad(n)}
        </span>
        <span className="xp-hint" key={hint}>
          {hint}
        </span>
      </div>

      <div
        className="xp-fan"
        data-mode="hover"
        ref={stageRef}
        style={{ height: wrapH * scale }}
        onPointerMove={onMove}
        onPointerLeave={onLeave}
        onClick={onClick}
      >
        <div
          className="xp-fan-inner"
          style={{
            "--xp-wrap-w": `${WRAP_W}px`,
            "--xp-w": `${CARD_W}px`,
            "--xp-h": `${cardH}px`,
            "--xp-top": `${TOP}px`,
            "--xp-drop": `${DROP}px`,
            height: wrapH,
            transform: `scale(${scale})`,
          }}
        >
          <div
            className="xp-sway"
            style={{ transformOrigin: `${WRAP_W / 2}px ${TOP + cardH + DROP}px` }}
          >
            <div className="xp-grip" aria-hidden="true" />

            {items.map((item, i) => (
              <ExperienceCard
                key={item.id}
                item={item}
                index={i}
                mode="hover"
                active={active === i}
                register={register}
                toggleProps={toggleProps(i)}
              />
            ))}
          </div>
        </div>
      </div>
    </>
  );
}

export default HoverDeck;
