import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";

export const alt = "Second Look: is your Prince George's County home assessed too high?";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** One real figure from the build when it exists; otherwise the card carries no number at all. */
async function proof(): Promise<string | null> {
  try {
    const m = JSON.parse(await readFile(path.join(process.cwd(), "public/data/meta.json"), "utf8"));
    const ours = m?.backtest?.model?.within10;
    const theirs = m?.backtest?.baseline?.within10;
    if (typeof ours !== "number" || typeof theirs !== "number") return null;
    return `${Math.round(ours * 1000) / 10}% of test sales within 10%, vs ${Math.round(theirs * 1000) / 10}% for the state's value × market factor`;
  } catch {
    return null;
  }
}

export default async function Image() {
  const line = await proof();
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72, background: "radial-gradient(ellipse 80% 70% at 75% 10%, #10202d 0%, #07080a 60%)", color: "#f4f5f7", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <svg width="44" height="44" viewBox="0 0 20 20">
            <rect x="1.5" y="1.5" width="11" height="11" rx="3" fill="#f4f5f7" />
            <rect x="7.5" y="7.5" width="11" height="11" rx="3" fill="none" stroke="#a8dcff" strokeWidth="1.6" />
          </svg>
          <div style={{ fontSize: 34, fontWeight: 600, letterSpacing: -1 }}>Second Look</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 76, fontWeight: 700, letterSpacing: -3, lineHeight: 1.02, maxWidth: 900 }}>Is your home assessed too high?</div>
          <div style={{ marginTop: 22, fontSize: 28, color: "#a9adb5", maxWidth: 900 }}>A free check for Prince George&apos;s County homeowners: a tested model, real nearby sales, and the free appeal deadline.</div>
        </div>
        <div style={{ display: "flex", fontSize: 22, color: "#a8dcff" }}>{line ?? "Prince George's County, Maryland"}</div>
      </div>
    ),
    size,
  );
}
