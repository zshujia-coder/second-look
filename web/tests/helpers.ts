import fs from "node:fs";
import path from "node:path";
import type { Model } from "@/lib/scorer";
import type { Shard } from "@/lib/types";

export const ROOT = path.resolve(__dirname, "..");
export const readJson = <T,>(rel: string): T => JSON.parse(fs.readFileSync(path.join(ROOT, rel), "utf8")) as T;
export const shard = (zip: string) => readJson<Shard>(`public/data/parcels/${zip}.json`);
export const model = () => readJson<Model>("scorer/avm-a.json");
export const feats = (zip: string) => readJson<Record<string, (number | null)[]>>(`scorer/features/${zip}.json`);
export const mismatch = () => new Set(readJson<string[]>("scorer/baseline-mismatch.json"));
