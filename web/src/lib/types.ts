/**
 * Types for the pipeline → web contract (docs/CONTRACT.md). Every numeric field may be
 * null: the contract says an unmeasured value is null and the UI must say "not measured".
 */
export type N = number | null;

export interface Replication {
  label: string;
  published: N;
  ours: N;
  unit: string;
  diff_pct: N;
  source_url: string;
  source_page?: string | null;
  diff_note?: string | null;
}

export interface ErrorStats {
  name: string;
  mdae_log: N;
  within10: N;
  mae_log?: N;
  within20?: N;
}

export interface Backtest {
  calibration?: { label: string; n: N } | null;
  model_with_sdat_feature?: (ErrorStats & { mae_log?: N; within20?: N }) | null;
  spatial_block?: { random_kfold: { n: N; mdae_log: N; within10: N }; spatial_block_kfold: { n: N; mdae_log: N; within10: N }; cell_size?: string } | null;
  train: { label: string; n: N } | null;
  test: { label: string; n: N } | null;
  baseline: ErrorStats | null;
  model: ErrorStats | null;
  flag: {
    rule: string;
    precision: N;
    recall: N;
    base_rate: N;
    n_flagged: N;
    threshold_flag1?: N;
    threshold_flag2?: N;
    levels?: Record<string, { threshold_ratio: N; n_flagged: N; precision: N; recall: N; base_rate: N; share_flagged: N; n: N }>;
  } | null;
  interval: { method: string; nominal: N; empirical_coverage: N } | null;
}

export interface RatioStats {
  label?: string;
  prb_ci95?: [number, number] | null;
  vei?: N;
  n_trimmed?: N;
  n: N;
  median_ratio: N;
  cod: N;
  prd: N;
  prb: N;
}

export interface RatioStudy {
  in_sample: RatioStats | null;
  out_of_sample: RatioStats | null;
  out_of_sample_raw?: RatioStats | null;
  iaao_targets: {
    cod_max: N;
    prd_range: [number, number] | null;
    prb_range: [number, number] | null;
    median_ratio_range?: [number, number] | null;
    source_url?: string;
    source_pages?: string;
  } | null;
  by_decile: { decile: number; price_lo: N; price_hi: N; median_ratio: N; n: N }[] | null;
  by_decile_note?: string | null;
  by_decile_proxy?: { decile: number; proxy_lo: N; proxy_hi: N; median_ratio: N; n: N }[] | null;
}

export interface Homestead {
  owner_occupied: N;
  no_application: N;
  share: N;
  by_purchase_year: { year: number; owner_occupied: N; no_application: N }[] | null;
  code_meanings: Record<string, string> | null;
  codes_verified: boolean | null;
  verification_note: string | null;
  avg_credit_usd: N;
  avg_credit_note?: string | null;
  definition?: string | null;
  by_purchase_year_note?: string | null;
  dls_pg_revenue_foregone?: Record<string, N> | null;
  dls_source_url?: string | null;
}

export interface AppealRoute {
  name: string;
  who?: string | null;
  deadline?: string | null;
  deadline_rule: string;
  form_rule?: string | null;
  url: string;
  form_url?: string | null;
}

export interface TaxRate {
  name: string;
  rate_per_100: N;
  source_url: string;
  /** Present on municipal rows: the county rate charged inside that town. */
  county_rate_in_town?: N;
  homestead_cap_pct?: string | number | null;
  tax_year?: string;
}

export interface Tax {
  rates: TaxRate[] | null;
  homestead_cap_pct: N;
  est_excess_tax_assumptions?: string | null;
  special_rates_fy2026?: { unincorporated_per_100: N; source_url: string; note: string } | null;
  appeal: {
    who_can_appeal_now: string | null;
    deadline: string | null;
    deadline_applies_to?: string | null;
    deadline_rule?: string | null;
    source_url: string | null;
    routes: AppealRoute[] | null;
    as_of?: string | null;
  } | null;
}

export interface Source {
  name: string;
  url: string;
  license: string;
}

export interface Meta {
  generated_at: string | null;
  vintage: string | null;
  replication: Replication[] | null;
  backtest: Backtest | null;
  ratio_study: RatioStudy | null;
  homestead: Homestead | null;
  tax: Tax | null;
  equity: unknown;
  replication_definition?: string | null;
  comps?: { time_adjusted_to: string | null; window_months: N; max_km: N; rule: string } | null;
  sdat_link?: { works_anonymously: boolean; note: string; search_url: string; how_to_search: string } | null;
  sources: Source[] | null;
  limitations: string[] | null;
}

export interface ZipStat {
  zip: string;
  city: string | null;
  n_parcels: N;
  n_residential: N;
  median_assessment: N;
  median_ratio: N;
  pct_flagged: N;
  homestead_gap_share: N;
  pct_flag2?: N;
  n_owner_occupied?: N;
  lat: N;
  lon: N;
}

export interface Streets {
  v: number;
  rows: [string, string, number][];
}

/** 0 = in line, 1 = worth a look, 2 = likely over-assessed. */
export type Flag = 0 | 1 | 2;

export interface Parcel {
  acct: string;
  addr: string;
  lat: N;
  lon: N;
  use: string | null;
  year_built: N;
  sqft: N;
  land_sqft: N;
  dwelling: string | null;
  grade: string | null;
  assess_cur: N;
  assess_prior: N;
  model_value: N;
  model_lo: N;
  model_hi: N;
  ratio: N;
  flag: Flag | null;
  est_excess_value: N;
  est_excess_tax_yr: N;
  last_sale_price: N;
  last_sale_date: string | null;
  comps: number[];
  sdat_url: string | null;
  /** SDAT valuation date of assess_cur (and of the model figures): decides the appeal route. */
  val_date: string | null;
}

export interface Sale {
  index: number;
  addr: string;
  lat: N;
  lon: N;
  price: N;
  date: string | null;
  sqft: N;
  year_built: N;
  assess_at_sale: N;
  time_adj_price: N;
}

export interface Shard {
  zip: string;
  parcels: Parcel[];
  sales: Sale[];
}

export interface PointsHeader {
  count: number;
  stride: number;
  bounds: [number, number, number, number];
  ratio_domain: [number, number];
}
