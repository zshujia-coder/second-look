import { SITE } from "./upstream.js";

const demoSources = [
  {
    path: "/demo-docs/sunrise-dr-measurement.html",
    label: "Synthetic living-area worksheet, measurement table",
    rows: [/^Main level\b/i, /^Family room\b/i],
    omitColumn: 2,
  },
  {
    path: "/demo-docs/sunrise-dr-appraisal-excerpt.html",
    label: "Synthetic appraisal excerpt, page 2",
    rows: [/^Gross living area\b/i, /^Basement\b/i],
  },
];
const edgewoodSource = {
  path: "/demo-docs/edgewood-rd-measurement.html",
  label: "Synthetic Edgewood worksheet, interior measurement table",
  rows: [/^Whole level, interior\b/i],
  omitColumn: 1,
};

function extractRows(html, wanted, omitColumn) {
  const rows = [...html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)].map((match) =>
    [...match[1].matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi)]
      .filter((_, i) => i !== omitColumn)
      .map((cell) => cell[1].replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim())
      .join(" | "),
  );
  return rows.filter((row) => wanted.some((pattern) => pattern.test(row)));
}

// Only fetch fixed, public synthetic pages for the two demo parcels.
// ChatGPT sees the source rows, then extracts and explains the measurement.
export async function demoDocuments(acct, fetcher = fetch) {
  const sources = acct === "17020093997" ? demoSources : acct === "17010004275" ? [edgewoodSource] : [];
  return Promise.all(sources.map(async ({ path, label, rows, omitColumn }) => {
    const url = `${SITE}${path}`;
    try {
      const response = await fetcher(url, { redirect: "error", signal: AbortSignal.timeout(4500) });
      if (response.ok) {
        const excerpts = extractRows(await response.text(), rows, omitColumn);
        if (excerpts.length === rows.length) {
          return { type: "text", text: `${label} (${url})\n${excerpts.join("\n")}` };
        }
      }
    } catch {
      // Supply the independent source link when its source rows cannot be read.
    }
    return { type: "text", text: `${label}: ${url}. Read this source before reporting its figures.` };
  }));
}
