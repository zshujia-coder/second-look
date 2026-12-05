import fs from "node:fs";
import path from "node:path";
import { parseShard } from "../shard";
import type { Meta, Shard, Streets } from "../types";

/** Tests read the REAL pipeline output in public/data; none of them invent a data row. */
export const DATA = path.resolve(import.meta.dirname, "../../../public/data");
export const has = (f: string) => fs.existsSync(path.join(DATA, f));
export const json = <T,>(f: string): T => JSON.parse(fs.readFileSync(path.join(DATA, f), "utf8")) as T;
export const meta = () => json<Meta>("meta.json");
export const streets = () => json<Streets>("streets.json");
export const shard = (zip: string): Shard => parseShard(json(`parcels/${zip}.json`));
export const shardFiles = () => (has("parcels") ? fs.readdirSync(path.join(DATA, "parcels")).filter((f) => f.endsWith(".json")) : []);
