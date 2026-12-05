"""Load the re-pulled SDAT file (raw/sdat_pg2/pg_full.csv) into a tidy DataFrame with short names.

Every downstream script imports `load_parcels()` so the column mapping lives in one place.
"""
import os
import re

import numpy as np
import pandas as pd

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, "raw")
SRC = os.path.join(RAW, "sdat_pg2", "pg_full.csv")

SHORT = {
    "account_id_mdp_field_acctid": "acct",
    "real_property_search_link": "sdat_link",
    "mdp_longitude_mdp_field_digxcord_converted_to_wgs84": "lon",
    "mdp_latitude_mdp_field_digycord_converted_to_wgs84": "lat",
    "record_key_district_ward_sdat_field_2": "district",
    "record_key_account_number_sdat_field_3": "acctno",
    "record_key_subdistrict_sdat_field_4": "subdistrict",
    "record_key_owner_occupancy_code_mdp_field_ooi_sdat_field_6": "ooi",
    "mdp_street_address_mdp_field_address": "mdp_addr",
    "mdp_street_address_city_mdp_field_city": "mdp_city",
    "mdp_street_address_zip_code_mdp_field_zipcode": "mdp_zip",
    "mdp_street_address_units_mdp_field_strtunt": "mdp_unit",
    "premise_address_number_mdp_field_premsnum_sdat_field_20": "p_num",
    "premise_address_number_suffix_sdat_field_21": "p_numsfx",
    "premise_address_direction_mdp_field_premsdir_sdat_field_22": "p_dir",
    "premise_address_name_mdp_field_premsnam_sdat_field_23": "p_name",
    "premise_address_type_mdp_field_premstyp_sdat_field_24": "p_type",
    "premise_address_city_mdp_field_premcity_sdat_field_25": "p_city",
    "premise_address_zip_code_mdp_field_premzip_sdat_field_26": "p_zip",
    "premise_address_condominium_unit_no_sdat_field_28": "p_unit",
    "town_code_mdp_field_towncode_desctown_sdat_field_36": "town",
    "subdivision_code_mdp_field_subdivsn_sdat_field_37": "subdiv",
    "exempt_class_mdp_field_exclass_descexcl_sdat_field_49": "exempt",
    "land_use_code_mdp_field_lu_desclu_sdat_field_50": "lu",
    "multi_parent_account_ind_sdat_field_55": "multi_parent",
    "tax_class_sdat_field_58": "tax_class",
    "municipal_tax_class_sdat_field_59": "muni_tax_class",
    "property_factors_location_waterfront_mdp_field_pflw_sdat_field_65": "waterfront",
    "sales_segment_1_transfer_number_mdp_field_transno1_sdat_field_79": "s1_transno",
    "sales_segment_1_how_conveyed_ind_mdp_field_convey1_sdat_field_87": "s1_conv",
    "sales_segment_1_transfer_date_yyyy_mm_dd_mdp_field_tradate_sdat_field_89": "s1_date",
    "sales_segment_1_consideration_mdp_field_considr1_sdat_field_90": "s1_price",
    "sales_segment_1_mkt_land_value_sdat_field_95": "s1_mkt_land",
    "sales_segment_1_mkt_improvement_value_sdat_field_96": "s1_mkt_imp",
    "sales_segment_2_how_conveyed_ind_sdat_field_107": "s2_conv",
    "sales_segment_2_transfer_date_yyyy_mm_dd_sdat_field_109": "s2_date",
    "sales_segment_2_consideration_sdat_field_110": "s2_price",
    "sales_segment_3_how_conveyed_ind_sdat_field_127": "s3_conv",
    "sales_segment_3_transfer_date_yyyy_mm_dd_sdat_field_129": "s3_date",
    "sales_segment_3_consideration_sdat_field_130": "s3_price",
    "base_cycle_data_land_value_sdat_field_154": "base_land",
    "base_cycle_data_improvements_value_sdat_field_155": "base_imp",
    "base_cycle_data_date_assessed_yyyy_mm_sdat_field_158": "base_date",
    "prior_assessment_year_total_assessment_sdat_field_161": "prior_assess",
    "current_cycle_data_land_value_mdp_field_names_nfmlndvl_curlndvl_and_sallndvl_sdat_field_164": "cur_land",
    "current_cycle_data_improvements_value_mdp_field_names_nfmimpvl_curimpvl_and_salimpvl_sdat_field_165": "cur_imp",
    "current_cycle_data_date_inspected_yyyy_mm_mdp_field_lastinsp_sdat_field_168": "cur_inspected",
    "current_cycle_data_date_assessed_yyyy_mm_mdp_field_lastassd_sdat_field_169": "cur_date",
    "current_assessment_year_total_phase_in_value_sdat_field_171": "phase_in",
    "current_assessment_year_total_assessment_sdat_field_172": "cur_assess",
    "prior_assessment_year_3_total_assessment_sdat_field_181": "prior3_assess",
    "tax_roll_values_tax_year_as_of_july_1_sdat_field_246": "roll_year",
    "tax_roll_values_county_assessment_sdat_field_247": "roll_county_assess",
    "tax_roll_values_state_assessment_sdat_field_248": "roll_state_assess",
    "tax_roll_values_municipal_assessment_sdat_field_249": "roll_muni_assess",
    "tax_roll_values_county_assessment_credit_sdat_field_251": "roll_county_credit",
    "tax_roll_values_homeowner_program_total_credit_sdat_field_253": "roll_hotc",
    "homestead_qualification_code_mdp_field_homqlcod_sdat_field_259": "hq",
    "homestead_qualification_date_mdp_field_homqldat_sdat_field_260": "hq_date",
    "special_dates_and_data_tax_court_date_yyyy_mm_dd_sdat_field_225": "tax_court_date",
    "special_dates_and_data_appeal_board_date_yyyy_mm_dd_sdat_field_226": "appeal_board_date",
    "c_a_m_a_system_data_dwelling_grade_code_and_description_mdp_field_strugrad_strudesc_sdat_field_230": "grade",
    "c_a_m_a_system_data_dwelling_condition_code_sdat_field_233": "condition",
    "c_a_m_a_system_data_year_built_yyyy_mdp_field_yearblt_sdat_field_235": "year_built",
    "c_a_m_a_system_data_number_of_dwelling_units_mdp_field_bldg_units_sdat_field_239": "units",
    "c_a_m_a_system_data_number_of_stories_mdp_field_bldg_story_sdat_field_240": "stories",
    "c_a_m_a_system_data_structure_area_sq_ft_mdp_field_sqftstrc_sdat_field_241": "sqft",
    "c_a_m_a_system_data_land_area_mdp_field_landarea_sdat_field_242": "land_area",
    "c_a_m_a_system_data_land_unit_of_measure_mdp_field_luom_sdat_field_243": "land_uom",
    "additional_c_a_m_a_data_dwelling_construction_code_mdp_field_strucnst_sdat_field_263": "construction",
    "additional_c_a_m_a_data_building_style_code_and_description_mdp_field_strustyl_descstyl_sdat_field_264": "style",
    "additional_c_a_m_a_data_dwelling_type_mdp_field_strubldg_sdat_field_265": "dwelling",
    "assessment_cycle_year_sdat_field_399": "cycle_year",
}

NUM = ["lon", "lat", "s1_price", "s1_mkt_land", "s1_mkt_imp", "s2_price", "s3_price",
       "base_land", "base_imp", "prior_assess", "cur_land", "cur_imp", "phase_in", "cur_assess",
       "prior3_assess", "roll_county_assess", "roll_state_assess", "roll_muni_assess",
       "roll_county_credit", "roll_hotc", "year_built", "units", "stories", "sqft", "land_area"]

RES_LU = ["Residential (R)", "Town House (TH)", "Residential Condominium (U)"]


def parse_date(s, fmt="%Y.%m.%d"):
    return pd.to_datetime(s.astype(str), format=fmt, errors="coerce")


def load_parcels(path=SRC):
    df = pd.read_csv(path, dtype=str, keep_default_na=False, na_values=[""])
    # The SODA CSV export uses display names; normalise them to the API field names.
    norm = lambda s: re.sub(r"[^a-z0-9]+", "_", s.lower()).strip("_")
    df = df.rename(columns={c: SHORT.get(norm(c), norm(c)) for c in df.columns})
    missing = [v for v in SHORT.values() if v not in df.columns]
    if missing:
        raise KeyError("columns not found after rename: %s" % missing)
    for c in NUM:
        if c in df:
            df[c] = pd.to_numeric(df[c], errors="coerce")
    for c in ["s1_date", "s2_date", "s3_date", "appeal_board_date", "tax_court_date"]:
        df[c + "_dt"] = parse_date(df[c])
    df["year_built"] = df["year_built"].where(df["year_built"] > 1700)
    df["sqft"] = df["sqft"].where(df["sqft"] > 0)
    # land area: LUOM 'A' = acres, 'S' = square feet (SDAT layout). Normalise to sq ft.
    uom = df["land_uom"].fillna("").str.upper().str[:1]
    df["land_sqft"] = np.where(uom == "A", df["land_area"] * 43560.0,
                               np.where(uom == "S", df["land_area"], np.nan))
    df["fcv_cur"] = df["cur_land"].fillna(0) + df["cur_imp"].fillna(0)
    df["fcv_base"] = df["base_land"].fillna(0) + df["base_imp"].fillna(0)
    df["is_res"] = df["lu"].isin(RES_LU)
    df["zip5"] = df["p_zip"].fillna("").str[:5]
    return df


def street_label(df):
    """Upper-case 'NAME TYPE' with optional direction, e.g. 'KNOX RD', 'N CAPITOL ST'."""
    parts = [df["p_dir"].fillna(""), df["p_name"].fillna(""), df["p_type"].fillna("")]
    s = parts[0].str.strip() + " " + parts[1].str.strip() + " " + parts[2].str.strip()
    return s.str.upper().str.replace(r"\s+", " ", regex=True).str.strip()


def address_line(df):
    num = df["p_num"].fillna("").str.lstrip("0")
    sfx = df["p_numsfx"].fillna("").str.strip()
    unit = df["p_unit"].fillna("").str.strip()
    st = street_label(df)
    a = (num + sfx + " " + st).str.strip()
    a = np.where(unit != "", a + " UNIT " + unit, a)
    return pd.Series(a, index=df.index).str.replace(r"\s+", " ", regex=True).str.strip()
