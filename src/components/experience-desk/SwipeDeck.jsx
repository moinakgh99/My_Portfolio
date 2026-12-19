import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createSpringBank } from "../../utils/spring";
import ExperienceCard from "./ExperienceCard";
import { pad } from "./experienceData";

/* ── Geometry / motion ─────────────────────────────────────────── */
const PEEK = 11; // px of each buried card that peeks out above the top one
const MAX_VISIBLE = 2; // buried cards that are drawn at all
const FLING_DIST = 90; // px dragged to count as a flick
const FLING_SPEED = 0.5; // px/ms

const PROPS = {
  x: { value: 0, k: 260, c: 26 },
  y: { value: 0, k: 280, c: 26 },
  rot: { value: 0, k: 240, c: 22 },
  s: { value: 1, k: 300, c: 26, eps: 0.002 },
  dim: { value: 0, k: 200, c: 26, eps: 0.002 },
  op: { value: 1, k: 260, c: 30, eps: 0.002 },
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function paint(els, i, v) {
  const card = els.card[i];
  if (!card) return;
  card.style.transform = `translate3d(${v.x}px, ${v.y}px, 0) rotate(${v.rot}deg) scale(${v.s})`;
  card.style.opacity = v.op.toFixed(3);
  card.style.setProperty("--dim", v.dim.toFixed(3));
}

function SwipeDeck({ items, reduce, onOpen, syncTo = null }) {
  const n = items.length;
  const [cur, setCur] = useState(0);

  const els = useRef({ slot: [], card: [], face: [] });
  const bankRef = useRef(null);
  const curRef = useRef(0);
  const busy = useRef(false);
  const entering = useRef(null); // card that is flying back in (Prev)
  const leaving = useRef(null); // card that was just flicked to the back
  const drag = useRef(null);
  const timers = useRef([]);
  const needSnap = useRef(true);

  const register = useCallback((key, i, el) => {
    els.current[key][i] = el;
  }, []);

  // the details modal moved to another card → bring it to the front
  const [prevSync, setPrevSync] = useState(syncTo);
  if (syncTo !== prevSync) {
    setPrevSync(syncTo);
    if (syncTo !== null && syncTo !== cur) setCur(syncTo);
  }

  const later = (fn, ms) => {
    timers.current.push(setTimeout(fn, ms));
  };

  /* ── spring bank ─────────────────────────────────────────────── */
  useLayoutEffect(() => {
    const bank = createSpringBank({
      count: n,
      props: PROPS,
      render: (i, v) => paint(els.current, i, v),
    });
    bankRef.current = bank;
    needSnap.current = true;
    const pending = timers.current;
    return () => {
      bank.destroy();
      bankRef.current = null;
      pending.forEach(clearTimeout);
    };
  }, [n]);

  useLayoutEffect(() => {
    bankRef.current?.setInstant(reduce);
  }, [reduce]);

  /* ── lay the stack out for the current front card ────────────── */
  const layout = useCallback(
    (snapAll) => {
      const bank = bankRef.current;
      if (!bank) return;
      const cur0 = curRef.current;
      const H = els.current.slot[0]?.offsetHeight || 0;
      const W = window.innerWidth;
      const enter = entering.current;
      const left = leaving.current;
      entering.current = null;
      leaving.current = null;

      for (let i = 0; i < n; i++) {
        const k = (i - cur0 + n) % n; // 0 = top of the deck
        const kk = Math.min(k, MAX_VISIBLE);
        const s = 1 - kk * 0.045;
        // cards are scaled about their centre, so cancel the shift of the top edge
        const y = -kk * PEEK - ((1 - s) * H) / 2;
        const op = k > MAX_VISIBLE ? 0 : 1;
        const snap = { snap: snapAll };

        if (els.current.slot[i]) els.current.slot[i].style.zIndex = n - k;

        if (enter && enter.i === i) {
          // comes back in from the side it left by
          bank.set(i, "x", -W * 1.1, { snap: true });
          bank.set(i, "rot", -14, { snap: true });
          bank.set(i, "y", 0, { snap: true });
          bank.set(i, "s", 1, { snap: true });
          bank.set(i, "op", 1, { snap: true });
          bank.set(i, "dim", 0, { snap: true });
          bank.set(i, "x", 0);
          bank.set(i, "rot", 0);
          continue;
        }

        if (left === i) {
          // was flicked away – slip it under the deck, unseen
          bank.set(i, "x", 0, { snap: true });
          bank.set(i, "rot", 0, { snap: true });
          bank.set(i, "y", y, { snap: true });
          bank.set(i, "s", s, { snap: true });
          bank.set(i, "dim", kk * 0.22, { snap: true });
          bank.set(i, "op", 0, { snap: true });
          bank.set(i, "op", op);
          continue;
        }

        bank.set(i, "x", 0, snap);
        bank.set(i, "rot", 0, snap);
        bank.set(i, "y", y, snap);
        bank.set(i, "s", s, snap);
        bank.set(i, "dim", kk * 0.22, snap);
        bank.set(i, "op", op, snap);
      }
    },
    [n],
  );

  useLayoutEffect(() => {
    // a change nobody animated (modal navigation) is placed instantly
    const external = curRef.current !== cur;
    curRef.current = cur;
    layout(needSnap.current || external);
    needSnap.current = false;
  }, [cur, layout]);

  // re-lay out when the card height changes (rotation, font load, resize)
  useEffect(() => {
    const slot = els.current.slot[0];
    if (!slot) return undefined;
    const ro = new ResizeObserver(() => layout(true));
    ro.observe(slot);
    return () => ro.disconnect();
  }, [layout]);

  /* ── moving through the deck ─────────────────────────────────── */
  const commit = (next) => {
    curRef.current = next;
    setCur(next);
    later(() => {
      busy.current = false;
    }, reduce ? 0 : 320);
  };

  const flick = (sign) => {
    const bank = bankRef.current;
    if (!bank || busy.current || n < 2) return;
    busy.current = true;
    const front = curRef.current;
    bank.set(front, "x", sign * window.innerWidth * 1.1);
    bank.set(front, "rot", sign * 16);
    later(
      () => {
        leaving.current = front;
        commit((front + 1) % n);
      },
      reduce ? 0 : 230,
    );
  };

  const back = () => {
    if (busy.current || n < 2) return;
    busy.current = true;
    const prev = (curRef.current - 1 + n) % n;
    entering.current = { i: prev };
    commit(prev);
  };

  /* ── dragging the top card ───────────────────────────────────── */
  const dragHandlers = (i) => ({
    onPointerDown: (e) => {
      if (curRef.current !== i || busy.current) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;
      drag.current = {
        id: e.pointerId,
        x0: e.clientX,
        y0: e.clientY,
        lastX: e.clientX,
        lastT: e.timeStamp,
        vx: 0,
        live: false,
      };
    },
    onPointerMove: (e) => {
      const d = drag.current;
      const bank = bankRef.current;
      if (!d || d.id !== e.pointerId || !bank) return;

      const dx = e.clientX - d.x0;
      const dy = e.clientY - d.y0;

      if (!d.live) {
        // only take over once the gesture is clearly horizontal
        if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy)) return;
        d.live = true;
        e.currentTarget.setPointerCapture(e.pointerId);
      }

      const dt = Math.max(1, e.timeStamp - d.lastT);
      d.vx = 0.8 * d.vx + 0.2 * ((e.clientX - d.lastX) / dt);
      d.lastX = e.clientX;
      d.lastT = e.timeStamp;

      bank.set(i, "x", dx, { snap: true });
      bank.set(i, "rot", clamp(dx * 0.05, -12, 12), { snap: true });
      bank.set(i, "y", -Math.min(Math.abs(dx) * 0.04, 8), { snap: true });
    },
    onPointerUp: (e) => {
      const d = drag.current;
      drag.current = null;
      const bank = bankRef.current;
      if (!d || d.id !== e.pointerId || !bank) return;

      // a tap (no drag) opens the details
      if (!d.live) {
        const moved = Math.hypot(e.clientX - d.x0, e.clientY - d.y0);
        if (moved < 8 && !busy.current) onOpen?.(i);
        return;
      }

      const dx = e.clientX - d.x0;
      if (Math.abs(dx) > FLING_DIST || Math.abs(d.vx) > FLING_SPEED) {
        flick(dx === 0 ? -1 : Math.sign(dx));
      } else {
        bank.set(i, "x", 0);
        bank.set(i, "rot", 0);
        bank.set(i, "y", 0);
      }
    },
    onPointerCancel: () => {
      const d = drag.current;
      drag.current = null;
      if (!d?.live) return;
      const bank = bankRef.current;
      bank?.set(i, "x", 0);
      bank?.set(i, "rot", 0);
      bank?.set(i, "y", 0);
    },
  });

  const front = items[cur];

  return (
    <>
      <div className="xp-deck" data-mode="swipe">
        {items.map((item, i) => {
          const k = (i - cur + n) % n;
          return (
            <ExperienceCard
              key={item.id}
              item={item}
              index={i}
              mode="swipe"
              active={k === 0}
              register={register}
              slotProps={{ inert: k !== 0, "aria-hidden": k !== 0 || undefined }}
              cardProps={dragHandlers(i)}
            />
          );
        })}
      </div>

      <div className="xp-controls">
        <button
          type="button"
          className="xp-nav"
          onClick={back}
          aria-label="Previous card"
        >
          ←
        </button>

        <span className="xp-count" aria-hidden="true">
          <b>{pad(cur + 1)}</b> / {pad(n)}
        </span>

        <button
          type="button"
          className="xp-nav"
          onClick={() => flick(-1)}
          aria-label="Next card"
        >
          →
        </button>
      </div>

      <p className="xp-swipe-hint" aria-hidden="true">
        Tap the card to open · swipe to flip
      </p>

      <p className="xp-sr" aria-live="polite">
        Card {cur + 1} of {n}: {front.role}, {front.org}, {front.period}
      </p>
    </>
  );
}

export default SwipeDeck;
