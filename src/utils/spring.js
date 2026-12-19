/*
  Spring bank — a tiny physics engine for the Experience deck.

  Drives several numeric values per item (y, scale, tilt…) from ONE
  requestAnimationFrame loop and hands the results to a render callback that
  writes straight to the DOM, so hovering a card never triggers a React
  re-render per frame. The loop sleeps as soon as every spring has settled.

  props: { name: { value, k, c, eps? } }   k = stiffness, c = damping
*/

const STEP = 1 / 120; // fixed sub-step keeps stiff springs stable

export function createSpringBank({ count, props, render }) {
  const names = Object.keys(props);

  const springs = Array.from({ length: count }, () => {
    const s = {};
    for (const n of names) s[n] = { x: props[n].value, v: 0, t: props[n].value };
    return s;
  });
  const values = Array.from({ length: count }, () => ({}));

  let raf = 0;
  let last = 0;
  let running = false;
  let instant = false;
  let destroyed = false;

  function frame(now) {
    if (destroyed) return;
    // first frame after waking has no previous timestamp → assume 60fps
    const dt = last < 0 ? 1 / 60 : Math.min(Math.max((now - last) / 1000, 0), 1 / 30);
    last = now;

    let moving = false;

    for (let i = 0; i < count; i++) {
      for (const n of names) {
        const sp = springs[i][n];
        const { k, c, eps = 0.01 } = props[n];

        if (Math.abs(sp.t - sp.x) < eps && Math.abs(sp.v) < eps * 20) {
          sp.x = sp.t;
          sp.v = 0;
        } else {
          let left = dt;
          while (left > 0) {
            const h = Math.min(STEP, left);
            sp.v += (-k * (sp.x - sp.t) - c * sp.v) * h;
            sp.x += sp.v * h;
            left -= h;
          }
          moving = true;
        }
        values[i][n] = sp.x;
      }
      render(i, values[i]);
    }

    if (moving) raf = requestAnimationFrame(frame);
    else running = false;
  }

  function wake() {
    if (running || destroyed) return;
    running = true;
    last = -1;
    raf = requestAnimationFrame(frame);
  }

  return {
    /** Move a spring toward `target`. `snap` jumps there with no motion. */
    set(i, name, target, { snap = false } = {}) {
      const sp = springs[i]?.[name];
      if (!sp) return;
      sp.t = target;
      if (snap || instant) {
        sp.x = target;
        sp.v = 0;
      }
      wake();
    },
    get(i, name) {
      return springs[i][name].x;
    },
    /** prefers-reduced-motion: every change lands instantly. */
    setInstant(value) {
      instant = value;
    },
    destroy() {
      destroyed = true;
      cancelAnimationFrame(raf);
    },
  };
}
