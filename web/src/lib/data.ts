"use client";

import { useEffect, useState } from "react";
import { parseShard } from "./shard";
import { bucketOf, indexFromShard, parseIndex, type IndexRow, type Manifest } from "./split";
import type { Meta, PointsHeader, Shard, Streets, ZipStat } from "./types";

/**
 * Client data access for /data/*. The pipeline is still writing these files while the app runs,
 * so a 404 is a normal state ("building"), not an error: hooks re-check every 20 s until the
 * file lands. Results are cached per URL for the session.
 */
export type Loadable<T> = { status: "loading" } | { status: "building" } | { status: "error"; error: string } | { status: "ready"; data: T };

class Missing extends Error {}

const cache = new Map<string, Promise<unknown>>();

async function get(url: string, kind: "json" | "bin"): Promise<unknown> {
  const res = await fetch(url, { cache: "no-cache" });
  if (res.status === 404) throw new Missing(url);
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  // A static host may answer a missing JSON with the HTML 404 page.
  const type = res.headers.get("content-type") ?? "";
  if (kind === "json" && type.includes("text/html")) throw new Missing(url);
  return kind === "json" ? res.json() : res.arrayBuffer();
}

export function load<T>(url: string, kind: "json" | "bin" = "json", parse?: (raw: unknown) => T): Promise<T> {
  let p = cache.get(url) as Promise<T> | undefined;
  if (!p) {
    p = get(url, kind).then((raw) => (parse ? parse(raw) : (raw as T)));
    p.catch(() => cache.delete(url));
    cache.set(url, p);
  }
  return p;
}

const RETRY_MS = 20_000;

export function useLoad<T>(url: string | null, kind: "json" | "bin" = "json", parse?: (raw: unknown) => T): Loadable<T> {
  const [state, setState] = useState<{ url: string | null; value: Loadable<T> }>({ url, value: { status: "loading" } });
  useEffect(() => {
    if (!url) return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const run = () => {
      load<T>(url, kind, parse).then(
        (data) => alive && setState({ url, value: { status: "ready", data } }),
        (e) => {
          if (!alive) return;
          if (e instanceof Missing) {
            setState({ url, value: { status: "building" } });
            timer = setTimeout(run, RETRY_MS);
          } else setState({ url, value: { status: "error", error: String(e?.message ?? e) } });
        },
      );
    };
    run();
    return () => {
      alive = false;
      if (timer) clearTimeout(timer);
    };
    // parse is a module-level function at every call site
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, kind]);
  if (!url) return { status: "loading" };
  return state.url === url ? state.value : { status: "loading" };
}

export const URLS = {
  meta: "/data/meta.json",
  streets: "/data/streets.json",
  zips: "/data/zips.json",
  zipsGeo: "/data/zips.geojson",
  points: "/data/points.bin",
  pointsHeader: "/data/points.json",
  shard: (zip: string) => `/data/parcels/${zip}.json`,
};

export const useMeta = () => useLoad<Meta>(URLS.meta);
export const useStreets = () => useLoad<Streets>(URLS.streets);
export const useZips = () => useLoad<ZipStat[]>(URLS.zips);
export const useZipsGeo = () => useLoad<GeoJSON.FeatureCollection>(URLS.zipsGeo);
export const useShard = (zip: string | null) => useLoad<Shard>(zip && /^\d{5}$/.test(zip) ? URLS.shard(zip) : null, "json", parseShard);
export const loadShard = (zip: string) => load<Shard>(URLS.shard(zip), "json", parseShard);

export async function loadPoints(): Promise<{ header: PointsHeader; data: Float32Array }> {
  const [header, buf] = await Promise.all([load<PointsHeader>(URLS.pointsHeader), load<ArrayBuffer>(URLS.points, "bin")]);
  const data = new Float32Array(buf);
  const stride = header.stride || 3;
  if (data.length % stride !== 0) throw new Error("points.bin length is not a multiple of the stride");
  return { header: { ...header, stride }, data };
}

/** The slim per-zip search index (public/split/idx), or the full shard reduced to it. */
export async function loadIndex(zip: string): Promise<IndexRow[]> {
  try {
    return await load<IndexRow[]>(`/split/idx/${zip}.json`, "json", parseIndex);
  } catch {
    return indexFromShard(await loadShard(zip));
  }
}

/**
 * The shard chunk holding one account (public/split/acct/<zip>/<k>.json, ~400 KB), parsed with the
 * same contract parser. Falls back to the full pipeline shard.
 */
export async function loadParcelShard(zip: string, acct: string): Promise<Shard> {
  try {
    const m = await load<Manifest>("/split/manifest.json");
    const z = m.zips[zip];
    if (z) {
      const s = await load<Shard>(`/split/acct/${zip}/${bucketOf(acct, z.chunks)}.json`, "json", parseShard);
      if (s.parcels.some((p) => p.acct === acct)) return s;
    }
  } catch {
    /* fall through to the full shard */
  }
  return loadShard(zip);
}

export function useParcelShard(zip: string, acct: string): Loadable<Shard> {
  const [state, setState] = useState<{ key: string; value: Loadable<Shard> }>({ key: "", value: { status: "loading" } });
  const key = `${zip}/${acct}`;
  useEffect(() => {
    let alive = true;
    loadParcelShard(zip, acct).then(
      (data) => alive && setState({ key, value: { status: "ready", data } }),
      (e) => alive && setState({ key, value: e instanceof Missing ? { status: "building" } : { status: "error", error: String(e?.message ?? e) } }),
    );
    return () => {
      alive = false;
    };
  }, [zip, acct, key]);
  return state.key === key ? state.value : { status: "loading" };
}

export const isMissing = (e: unknown) => e instanceof Missing;
