// Shapes of the pipeline's files (docs/CONTRACT.md) and of the shared results the site and the
// ChatGPT integration both use (docs/V1_CONTRACT.md).

export type Row = (string | number | null | number[])[];

export interface Shard {
  zip: string;
  cols: string[];
  rows: Row[];
  sales_cols: string[];
  sales: (string | number | null)[][];
  generated_at?: string;
}

export interface Parcel {
  acct: string;
  addr: string;
  zip: string;
  city: string | null;
  lat: number | null;
  lon: number | null;
  use: string | null;
  year_built: number | null;
  sqft: number | null;
  land_sqft: number | null;
  dwelling: string | null;
  grade: string | null;
  assess_cur: number | null;
  assess_prior: number | null;
  model_value: number | null;
  model_lo: number | null;
  model_hi: number | null;
  ratio: number | null;
  flag: 0 | 1 | 2 | null;
  est_excess_value: number | null;
  est_excess_tax_yr: number | null;
  last_sale_price: number | null;
  last_sale_date: string | null;
  comps: number[] | null;
  sdat_url: string | null;
  val_date: string | null;
}

export interface Sale {
  addr: string;
  lat: number;
  lon: number;
  price: number;
  date: string;
  sqft: number | null;
  year_built: number | null;
  assess_at_sale: number | null;
  time_adj_price: number;
}

export interface IndexSeries {
  method: string;
  mid_ms: number[];
  logq: number[];
}

export interface Comp {
  letter: string;
  addr: string;
  lat: number;
  lon: number;
  sale_price: number;
  sale_date: string;
  /** sale price moved to the subject's valuation date with the county repeat-sales index */
  price_at_val_date: number;
  index_factor: number;
  sqft: number | null;
  year_built: number | null;
  distance_km: number;
  sqft_diff_pct: number | null;
  year_diff: number | null;
  months_from_val_date: number;
  /** the sold property's land use on SDAT's record, when it is in the same ZIP file (null if not found) */
  use?: string | null;
  reasons: string[];
}

export type RouteId = "notice_appeal" | "petition_for_review" | "new_owner_appeal" | "error_review";

export interface RouteStep {
  id: RouteId;
  name: string;
  status: "applies" | "possible" | "needs_fact" | "closed" | "not_applicable";
  deadline: string | null; // ISO date, America/New_York calendar date
  deadline_label: string;
  days_left: number | null;
  rule_quote: string;
  rule_source: string;
  how: string;
  form_url: string | null;
  file_url: string | null;
  caution: string | null;
}

export interface RouteResult {
  as_of: string;
  /** reassessed_for: this home's own reassessment January 1 (current season or next); season_reassessment: the January 1 this season's notices are for */
  cycle: { reassessed_for: string | null; season_reassessment: string; area: string | null; area_quote: string | null; area_quote_note: string | null };
  primary: RouteId | null;
  steps: RouteStep[];
  ask: { fact: "notice_date" | "purchase_date" | null; question: string | null };
  conflicts: string[];
  office: { name: string; address: string; phone: string; hours: string; source: string };
}
