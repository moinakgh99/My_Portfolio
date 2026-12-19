import { useCallback, useEffect, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import {
  AlignLeft,
  Award,
  Building2,
  Calendar,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Layers,
  ListChecks,
  Sparkles,
  Wrench,
  X,
} from "lucide-react";
import { pad } from "./experienceData";
import "../../styles/ExperienceModal.css";

/* Sections appear only when the entry actually has that field. */
const LIST_SECTIONS = [
  { key: "responsibilities", title: "Responsibilities", Icon: ListChecks },
  { key: "projects", title: "Projects & contributions", Icon: Layers },
  { key: "points", title: "Highlights", Icon: Sparkles },
  { key: "achievements", title: "Achievements & impact", Icon: Award },
];

const initials = (name) =>
  name
    .split(/\s+/)
    .filter((w) => /[A-Za-z0-9]/.test(w[0]))
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");

/* Transform that makes the panel look like the card it grew out of. */
function flip(from, to) {
  const dx = from.left + from.width / 2 - (to.left + to.width / 2);
  const dy = from.top + from.height / 2 - (to.top + to.height / 2);
  return `translate(${dx}px, ${dy}px) scale(${from.width / to.width}, ${from.height / to.height})`;
}

function Nav({ className, index, total, onPrev, onNext }) {
  return (
    <div className={className}>
      <button type="button" className="xm-step" onClick={onPrev} aria-label="Previous experience">
        <ChevronLeft size={18} />
      </button>
      <span className="xm-count" aria-hidden="true">
        <b>{pad(index + 1)}</b> / {pad(total)}
      </span>
      <button type="button" className="xm-step" onClick={onNext} aria-label="Next experience">
        <ChevronRight size={18} />
      </button>
    </div>
  );
}

function ExperienceModal({ items, index, reduce, onClose, onNavigate }) {
  const n = items.length;
  const item = items[index];

  const panelRef = useRef(null);
  const backdropRef = useRef(null);
  const closeBtn = useRef(null);
  const closing = useRef(false);
  const indexRef = useRef(index);
  const opener = useRef(typeof document !== "undefined" ? document.activeElement : null);

  useEffect(() => {
    indexRef.current = index;
  }, [index]);

  const originRect = useCallback(() => {
    const id = items[indexRef.current].id;
    return document.querySelector(`.xp-card[data-xp="${id}"]`)?.getBoundingClientRect() ?? null;
  }, [items]);

  /* ── open: the panel grows out of the card it came from ──────── */
  useLayoutEffect(() => {
    const panel = panelRef.current;
    if (reduce || !panel?.animate) return;
    const from = originRect();
    if (!from || !from.width) return;
    const to = panel.getBoundingClientRect();

    backdropRef.current?.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: 320,
      easing: "ease-out",
      fill: "both",
    });
    panel.animate(
      [
        { transform: `${flip(from, to)} rotateY(-16deg)`, opacity: 0.4 },
        { transform: "none", opacity: 1 },
      ],
      { duration: 620, easing: "cubic-bezier(0.22, 1.15, 0.36, 1)", fill: "both" },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ── close: fly back into the card, then unmount ─────────────── */
  const close = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    const panel = panelRef.current;
    const from = originRect();

    if (reduce || !panel?.animate || !from || !from.width) {
      onClose();
      return;
    }
    const to = panel.getBoundingClientRect();
    backdropRef.current?.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: 360,
      easing: "ease-in",
      fill: "forwards",
    });
    const anim = panel.animate(
      [
        { transform: "none", opacity: 1 },
        { transform: `${flip(from, to)} rotateY(12deg)`, opacity: 0 },
      ],
      { duration: 440, easing: "cubic-bezier(0.5, 0, 0.2, 1)", fill: "forwards" },
    );
    anim.onfinish = onClose;
  }, [reduce, onClose, originRect]);

  const go = useCallback(
    (step) => {
      if (!closing.current) onNavigate((indexRef.current + step + n) % n);
    },
    [n, onNavigate],
  );

  /* ── keyboard, focus, scroll lock ────────────────────────────── */
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        close();
      } else if (e.key === "ArrowRight") go(1);
      else if (e.key === "ArrowLeft") go(-1);
      else if (e.key === "Tab") {
        const nodes = panelRef.current?.querySelectorAll(
          'button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
        );
        if (!nodes?.length) return;
        const first = nodes[0];
        const last = nodes[nodes.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [close, go]);

  useEffect(() => {
    const body = document.body;
    const prev = { overflow: body.style.overflow, paddingRight: body.style.paddingRight };
    const gutter = window.innerWidth - document.documentElement.clientWidth;
    body.style.overflow = "hidden";
    if (gutter > 0) body.style.paddingRight = `${gutter}px`;
    closeBtn.current?.focus({ preventScroll: true });
    const back = opener.current;
    return () => {
      body.style.overflow = prev.overflow;
      body.style.paddingRight = prev.paddingRight;
      back?.focus?.({ preventScroll: true });
    };
  }, []);

  const onPanelMove = (e) => {
    if (e.pointerType === "touch") return;
    const panel = panelRef.current;
    const r = panel.getBoundingClientRect();
    panel.style.setProperty("--mx", `${e.clientX - r.left}px`);
    panel.style.setProperty("--my", `${e.clientY - r.top}px`);
  };

  const lists = LIST_SECTIONS.filter((s) => item[s.key]?.length);
  let order = 0;
  const stagger = () => ({ "--i": order++ });

  const navProps = { index, total: n, onPrev: () => go(-1), onNext: () => go(1) };

  return createPortal(
    <div className="xm-root" data-reduce={reduce}>
      <div className="xm-backdrop" ref={backdropRef} onClick={close} />

      <section
        className="xm-panel"
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="xm-title"
        onPointerMove={onPanelMove}
      >
        <span className="xm-edge" aria-hidden="true" />
        <span className="xm-shine" aria-hidden="true" />

        <button type="button" className="xm-close" ref={closeBtn} onClick={close} aria-label="Close experience details">
          <X size={18} />
        </button>

        <aside className="xm-rail">
          <span className="xm-num" aria-hidden="true">{pad(index + 1)}</span>

          <div className="xm-id" key={item.id}>
            <div className="xm-badge" aria-hidden="true">
              {item.logo ? <img src={item.logo} alt="" /> : initials(item.org)}
            </div>
            <h2 className="xm-org" id="xm-title">{item.org}</h2>
            <p className="xm-role">{item.role}</p>

            <p className="xm-meta"><Calendar size={14} /> {item.period}</p>
            {item.place && item.place !== item.org && (
              <p className="xm-meta"><Building2 size={14} /> {item.place}</p>
            )}
          </div>

          <Nav className="xm-nav xm-nav-desktop" {...navProps} />
        </aside>

        <div className="xm-body" key={item.id}>
          {item.desc && (
            <div className="xm-sec" style={stagger()}>
              <h3><AlignLeft size={14} /> About</h3>
              <p>{item.desc}</p>
            </div>
          )}

          {lists.map((sec) => (
            <div className="xm-sec" style={stagger()} key={sec.key}>
              <h3><sec.Icon size={14} /> {sec.title}</h3>
              <ul>
                {item[sec.key].map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </div>
          ))}

          {item.tags?.length > 0 && (
            <div className="xm-sec" style={stagger()}>
              <h3><Wrench size={14} /> Tools &amp; technologies</h3>
              <div className="xm-tags">
                {item.tags.map((t) => (
                  <span className="tl-chip" key={t}>{t}</span>
                ))}
              </div>
            </div>
          )}

          {item.links?.length > 0 && (
            <div className="xm-sec" style={stagger()}>
              <h3><ExternalLink size={14} /> Links</h3>
              <div className="xm-tags">
                {item.links.map((l) => (
                  <a className="xm-link" href={l.url} target="_blank" rel="noreferrer" key={l.url}>
                    {l.label} <ExternalLink size={12} />
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>

        <Nav className="xm-nav xm-nav-mobile" {...navProps} />
      </section>
    </div>,
    document.body,
  );
}

export default ExperienceModal;
