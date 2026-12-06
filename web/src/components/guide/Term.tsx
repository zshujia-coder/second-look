"use client";

import { useEffect, useId, useRef, useState } from "react";
import { GLOSSARY, type TermKey } from "./glossary";

/** A jargon word with a plain-language definition one tap away (button + popover, Esc closes). */
export function Term({ k, children }: { k: TermKey; children?: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const ref = useRef<HTMLSpanElement>(null);
  const d = GLOSSARY[k];
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  return (
    <span className="term" ref={ref}>
      <button type="button" className="term-btn" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)}>
        {children ?? d.term}
      </button>
      {open && (
        <span className="term-pop" id={id} role="note">
          <strong>{d.term}</strong> {d.def}
        </span>
      )}
    </span>
  );
}
