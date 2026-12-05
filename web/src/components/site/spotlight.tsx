"use client";

import { useEffect } from "react";

/**
 * One pointer listener for the whole app (from Shingle): every visible `.spot` surface gets
 * --mx / --my so its border lights up nearest the cursor. Mouse only, CSS variables only (no
 * React state), colour not motion, so it stays on under reduced motion.
 */
export function SpotlightField() {
  useEffect(() => {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const visible = new Set<HTMLElement>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const el = e.target as HTMLElement;
          if (e.isIntersecting) visible.add(el);
          else {
            visible.delete(el);
            el.style.setProperty("--mx", "-999px");
            el.style.setProperty("--my", "-999px");
          }
        }
      },
      { rootMargin: "200px" },
    );
    const watched = new WeakSet<Element>();
    const scan = (root: ParentNode) =>
      root.querySelectorAll(".spot").forEach((el) => {
        if (!watched.has(el)) {
          watched.add(el);
          io.observe(el);
        }
      });
    scan(document);
    const mo = new MutationObserver((muts) => {
      for (const m of muts) m.addedNodes.forEach((n) => n instanceof Element && (n.matches(".spot") ? scan(n.parentElement ?? document) : scan(n)));
    });
    mo.observe(document.body, { childList: true, subtree: true });
    let x = -9999;
    let y = -9999;
    let frame = 0;
    const paint = () => {
      frame = 0;
      for (const el of visible) {
        const r = el.getBoundingClientRect();
        el.style.setProperty("--mx", `${x - r.left}px`);
        el.style.setProperty("--my", `${y - r.top}px`);
      }
    };
    const queue = () => {
      if (!frame) frame = requestAnimationFrame(paint);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" && e.pointerType !== "pen") return;
      x = e.clientX;
      y = e.clientY;
      queue();
    };
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("scroll", queue, { passive: true, capture: true });
    return () => {
      cancelAnimationFrame(frame);
      io.disconnect();
      mo.disconnect();
      window.removeEventListener("pointermove", move);
      window.removeEventListener("scroll", queue, { capture: true });
    };
  }, []);
  return null;
}
