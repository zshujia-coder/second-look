"use client";
// The home page as one camera move: the county stays behind every section, and each section the reader
// reaches sets a shot (orbit, plan, one home, its sales as heights). Sections also reveal as they arrive.
// Without JavaScript, or with reduced motion, every section is simply visible and the scene holds still.
import { useEffect, useRef, useState, type ReactNode } from "react";
import Scene from "./Scene";
import type { SceneMark, SceneStems, SceneView } from "./CountyScene";

export interface Shot {
  view: SceneView;
  emph?: number;
  shift?: { x: number; y: number };
  focus?: { lat: number; lon: number } | null;
  marks?: SceneMark[];
  stems?: SceneStems | null;
}

export default function Story({ shots, chapters, label, children }: { shots: Record<string, Shot>; chapters: { id: string; name: string }[]; label: string; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState("overview");
  const [chapter, setChapter] = useState("overview");

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    el.classList.add("is-live");
    const secs = [...el.querySelectorAll<HTMLElement>("[data-shot]")];
    // the section crossing the middle of the screen owns the camera
    const io = new IntersectionObserver(
      (ens) => {
        for (const en of ens)
          if (en.isIntersecting) {
            const shot = en.target.getAttribute("data-shot") || "overview";
            setAt(shot);
            setChapter(en.target.getAttribute("data-chapter") || shot);
            en.target.classList.add("is-on");
          }
      },
      { rootMargin: "-48% 0px -48% 0px" },
    );
    // reveals start a little earlier than the camera moves
    const rv = new IntersectionObserver(
      (ens) => {
        for (const en of ens) if (en.isIntersecting) en.target.classList.add("is-seen");
      },
      { rootMargin: "0px 0px -12% 0px", threshold: 0.05 },
    );
    secs.forEach((s) => io.observe(s));
    el.querySelectorAll<HTMLElement>(".reveal").forEach((r) => rv.observe(r));
    return () => {
      io.disconnect();
      rv.disconnect();
    };
  }, []);

  const s = shots[at] ?? shots.overview;
  const idx = Math.max(0, chapters.findIndex((c) => c.id === chapter));
  return (
    <div ref={root} className="story" data-at={at}>
      <div className="story-stage">
        <Scene mode="hero" controls={false} view={s.view} emph={s.emph ?? 0} shift={s.shift} focus={s.focus ?? null} marks={s.marks ?? []} stems={s.stems ?? null} label={label} />
      </div>
      <nav className="story-rail" aria-label="Sections of this page">
        <ol>
          {chapters.map((c, i) => (
            <li key={c.id} className={i === idx ? "on" : i < idx ? "past" : undefined}>
              <a href={`#${c.id}`} aria-current={i === idx ? "step" : undefined}>
                <span className="ink">{String(i + 1).padStart(2, "0")}</span>
                <span className="nm">{c.name}</span>
              </a>
            </li>
          ))}
        </ol>
      </nav>
      {children}
    </div>
  );
}
