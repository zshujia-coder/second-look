// A reading layout: a sticky list of sections beside the article, so a long page has a map.
import type { ReactNode } from "react";

export default function DocShell({ toc, children, label = "On this page" }: { toc: { id: string; label: string }[]; children: ReactNode; label?: string }) {
  return (
    <div className="wrap doc">
      <nav className="toc" aria-label={label}>
        <p className="ink">{label}</p>
        <ol>
          {toc.map((t, i) => (
            <li key={t.id}>
              <a href={`#${t.id}`}>
                <span className="ink">{String(i + 1).padStart(2, "0")}</span>
                {t.label}
              </a>
            </li>
          ))}
        </ol>
      </nav>
      <div className="doc-body">{children}</div>
    </div>
  );
}
