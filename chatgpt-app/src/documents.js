import { SITE } from "./upstream.js";

const demoSources = [
  {
    path: "/demo-docs/sunrise-dr-measurement.html",
    label: "Synthetic living-area worksheet, measurement table",
    rows: [/^Main level\b/i, /^Family room\b/i],
  },
  {
    path: "/demo-docs/sunrise-dr-appraisal-excerpt.html",
    label: "Synthetic appraisal excerpt, page 2",
    rows: [/^Gross living area\b/i, /^Basement\b/i],
  },
];

function extractRows(html, wanted) {
  const rows = [...html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)].map((match) =>
    [...match[1].matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi)]
      .map((cell) => cell[1].replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim())
      .join(" | "),
  );
  return rows.filter((row) => wanted.some((pattern) => pattern.test(row)));
}

// Only fetch the two fixed, public synthetic pages for the exact demo parcel.
// ChatGPT sees the source rows, then extracts and explains the measurement.
export async function sunriseDocuments(fetcher = fetch) {
  return Promise.all(demoSources.map(async ({ path, label, rows }) => {
    const url = `${SITE}${path}`;
    try {
      const response = await fetcher(url, { redirect: "error", signal: AbortSignal.timeout(4500) });
      if (response.ok) {
        const excerpts = extractRows(await response.text(), rows);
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
