export const SITE = "https://second-look-flax.vercel.app";

export function problem(error, message) {
  return { ok: false, error, message };
}

export function secondLookApi(fetcher = fetch, today) {
  async function request(path, query) {
    const url = new URL(`/api/${path}`, SITE);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) url.searchParams.set(key, value);
    }
    try {
      const response = await fetcher(url, {
        headers: { accept: "application/json" },
        redirect: "error",
        signal: AbortSignal.timeout(10_000),
      });
      const body = await response.json();
      if (body?.ok === false && typeof body.message === "string") return body;
      if (response.ok && body?.ok === true) return body;
    } catch {
      // Network and deployment errors share one recoverable user-facing state.
    }
    return problem("upstream_unavailable", "Second Look data is temporarily unavailable. Try again in a moment.");
  }

  return {
    search: (q) => request("search", { q }),
    parcel: (facts) => request("parcel", { ...facts, today }),
    scenario: (acct, living_area_sqft) => request("scenario", { acct, living_area_sqft }),
  };
}
