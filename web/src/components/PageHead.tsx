// The header band every inner page opens with: title and lede on the left, the county (or a figure) on the
// right, and an optional strip of key figures beneath.
import type { ReactNode } from "react";

export default function PageHead({ title, lede, aside, figs, id = "ph" }: { title: ReactNode; lede?: ReactNode; aside?: ReactNode; figs?: { v: ReactNode; l: ReactNode; tone?: string }[]; id?: string }) {
  return (
    <header className="phead" aria-labelledby={id}>
      <div className="wrap phead-grid">
        <div className="phead-text">
          <h1 id={id}>{title}</h1>
          {lede && <p className="lede">{lede}</p>}
        </div>
        {aside && <div className="phead-aside">{aside}</div>}
      </div>
      {figs && figs.length > 0 && (
        <div className="wrap">
          <dl className="phead-figs" style={{ ["--n" as string]: figs.length }}>
            {figs.map((f, i) => (
              <div key={i}>
                <dt>{f.l}</dt>
                <dd className="ink" style={f.tone ? { color: f.tone } : undefined}>
                  {f.v}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </header>
  );
}
