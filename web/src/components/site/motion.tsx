"use client";

import { motion, useInView, useReducedMotion } from "motion/react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

const useIso = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * A block rises 28 px / 0.6 s once it scrolls in (Shingle's arrival curve). Server HTML, no-JS and
 * reduced motion all show the final state; only blocks still below the fold after hydration are
 * "armed" (moved to the start pose) and they play when they scroll in.
 */
export function Rise({ children, delay = 0, className }: { children: React.ReactNode; delay?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.2 });
  const reduce = useReducedMotion();
  const [armed, setArmed] = useState(false);
  useIso(() => {
    if (reduce || !ref.current) return;
    if (ref.current.getBoundingClientRect().top > window.innerHeight * 0.92) setArmed(true);
  }, [reduce]);
  const hidden = armed && !inView;
  return (
    <motion.div
      ref={ref}
      className={className}
      initial={false}
      animate={hidden ? { y: 28, opacity: 0 } : { y: 0, opacity: 1 }}
      transition={armed ? { y: { duration: 0.6, ease: [1 / 3, 1, 2 / 3, 1], delay }, opacity: { duration: 0.36, ease: "linear", delay } } : { duration: 0 }}
    >
      {children}
    </motion.div>
  );
}
