"""Re-pull the Prince George's County SDAT parcel file with the premise-address fields.

Source: Maryland Open Data, SODA dataset w3eb-4mzd ("Prince George's County Real Property
Assessments: Hidden Property Owner Names"), Public Domain.
https://opendata.maryland.gov/resource/w3eb-4mzd.csv

We $select only the fields we use. Grantor names, legal descriptions and mortgage amounts
are deliberately NOT requested, so no person's name ever lands on disk from this pull.

Output: raw/sdat_pg2/pg_full.csv  (+ pull_info.json with the row count and timestamp)
Usage:  python -I pull_sdat.py
"""
import csv
import io
import json
import os
import sys
import time
import urllib.parse
import urllib.request

BASE = "https://opendata.maryland.gov/resource/w3eb-4mzd.csv"
HERE = os.path.dirname(os.path.abspath(__file__))
OUT_DIR = os.path.join(HERE, "raw", "sdat_pg2")

FIELDS = [
    "account_id_mdp_field_acctid",
    "real_property_search_link",
    "mdp_longitude_mdp_field_digxcord_converted_to_wgs84",
    "mdp_latitude_mdp_field_digycord_converted_to_wgs84",
    "record_key_district_ward_sdat_field_2",
    "record_key_account_number_sdat_field_3",
    "record_key_subdistrict_sdat_field_4",
    "record_key_owner_occupancy_code_mdp_field_ooi_sdat_field_6",
    "mdp_street_address_mdp_field_address",
    "mdp_street_address_city_mdp_field_city",
    "mdp_street_address_zip_code_mdp_field_zipcode",
    "mdp_street_address_units_mdp_field_strtunt",
    "premise_address_number_mdp_field_premsnum_sdat_field_20",
    "premise_address_number_suffix_sdat_field_21",
    "premise_address_direction_mdp_field_premsdir_sdat_field_22",
    "premise_address_name_mdp_field_premsnam_sdat_field_23",
    "premise_address_type_mdp_field_premstyp_sdat_field_24",
    "premise_address_city_mdp_field_premcity_sdat_field_25",
    "premise_address_zip_code_mdp_field_premzip_sdat_field_26",
    "premise_address_condominium_unit_no_sdat_field_28",
    "town_code_mdp_field_towncode_desctown_sdat_field_36",
    "subdivision_code_mdp_field_subdivsn_sdat_field_37",
    "exempt_class_mdp_field_exclass_descexcl_sdat_field_49",
    "land_use_code_mdp_field_lu_desclu_sdat_field_50",
    "multi_parent_account_ind_sdat_field_55",
    "tax_class_sdat_field_58",
    "municipal_tax_class_sdat_field_59",
    "property_factors_location_waterfront_mdp_field_pflw_sdat_field_65",
    "sales_segment_1_transfer_number_mdp_field_transno1_sdat_field_79",
    "sales_segment_1_how_conveyed_ind_mdp_field_convey1_sdat_field_87",
    "sales_segment_1_transfer_date_yyyy_mm_dd_mdp_field_tradate_sdat_field_89",
    "sales_segment_1_consideration_mdp_field_considr1_sdat_field_90",
    "sales_segment_1_mkt_land_value_sdat_field_95",
    "sales_segment_1_mkt_improvement_value_sdat_field_96",
    "sales_segment_2_how_conveyed_ind_sdat_field_107",
    "sales_segment_2_transfer_date_yyyy_mm_dd_sdat_field_109",
    "sales_segment_2_consideration_sdat_field_110",
    "sales_segment_3_how_conveyed_ind_sdat_field_127",
    "sales_segment_3_transfer_date_yyyy_mm_dd_sdat_field_129",
    "sales_segment_3_consideration_sdat_field_130",
    "base_cycle_data_land_value_sdat_field_154",
    "base_cycle_data_improvements_value_sdat_field_155",
    "base_cycle_data_date_assessed_yyyy_mm_sdat_field_158",
    "prior_assessment_year_total_assessment_sdat_field_161",
    "current_cycle_data_land_value_mdp_field_names_nfmlndvl_curlndvl_and_sallndvl_sdat_field_164",
    "current_cycle_data_improvements_value_mdp_field_names_nfmimpvl_curimpvl_and_salimpvl_sdat_field_165",
    "current_cycle_data_date_inspected_yyyy_mm_mdp_field_lastinsp_sdat_field_168",
    "current_cycle_data_date_assessed_yyyy_mm_mdp_field_lastassd_sdat_field_169",
    "current_assessment_year_total_phase_in_value_sdat_field_171",
    "current_assessment_year_total_assessment_sdat_field_172",
    "prior_assessment_year_3_total_assessment_sdat_field_181",
    "tax_roll_values_tax_year_as_of_july_1_sdat_field_246",
    "tax_roll_values_county_assessment_sdat_field_247",
    "tax_roll_values_state_assessment_sdat_field_248",
    "tax_roll_values_municipal_assessment_sdat_field_249",
    "tax_roll_values_county_assessment_credit_sdat_field_251",
    "tax_roll_values_homeowner_program_total_credit_sdat_field_253",
    "homestead_qualification_code_mdp_field_homqlcod_sdat_field_259",
    "homestead_qualification_date_mdp_field_homqldat_sdat_field_260",
    "special_dates_and_data_tax_court_date_yyyy_mm_dd_sdat_field_225",
    "special_dates_and_data_appeal_board_date_yyyy_mm_dd_sdat_field_226",
    "c_a_m_a_system_data_dwelling_grade_code_and_description_mdp_field_strugrad_strudesc_sdat_field_230",
    "c_a_m_a_system_data_dwelling_condition_code_sdat_field_233",
    "c_a_m_a_system_data_year_built_yyyy_mdp_field_yearblt_sdat_field_235",
    "c_a_m_a_system_data_number_of_dwelling_units_mdp_field_bldg_units_sdat_field_239",
    "c_a_m_a_system_data_number_of_stories_mdp_field_bldg_story_sdat_field_240",
    "c_a_m_a_system_data_structure_area_sq_ft_mdp_field_sqftstrc_sdat_field_241",
    "c_a_m_a_system_data_land_area_mdp_field_landarea_sdat_field_242",
    "c_a_m_a_system_data_land_unit_of_measure_mdp_field_luom_sdat_field_243",
    "additional_c_a_m_a_data_dwelling_construction_code_mdp_field_strucnst_sdat_field_263",
    "additional_c_a_m_a_data_building_style_code_and_description_mdp_field_strustyl_descstyl_sdat_field_264",
    "additional_c_a_m_a_data_dwelling_type_mdp_field_strubldg_sdat_field_265",
    "assessment_cycle_year_sdat_field_399",
]

PAGE = 50000


def fetch(offset):
    q = urllib.parse.urlencode({
        "$select": ",".join(FIELDS),
        "$order": "account_id_mdp_field_acctid",
        "$limit": PAGE,
        "$offset": offset,
    })
    req = urllib.request.Request(BASE + "?" + q, headers={"User-Agent": "pg-tax-checkup-pipeline"})
    for attempt in range(5):
        try:
            with urllib.request.urlopen(req, timeout=300) as r:
                return r.read().decode("utf-8")
        except Exception as e:  # network hiccup: back off and retry
            print("retry", offset, e, file=sys.stderr)
            time.sleep(5 * (attempt + 1))
    raise RuntimeError("failed page at offset %d" % offset)


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    out = os.path.join(OUT_DIR, "pg_full.csv")
    n = 0
    offset = 0
    with open(out, "w", newline="") as f:
        w = None
        while True:
            text = fetch(offset)
            rows = list(csv.reader(io.StringIO(text)))
            header, body = rows[0], rows[1:]
            if w is None:
                w = csv.writer(f)
                w.writerow(header)
            w.writerows(body)
            n += len(body)
            print("offset", offset, "rows", len(body), file=sys.stderr)
            if len(body) < PAGE:
                break
            offset += PAGE
    info = {"dataset": "w3eb-4mzd", "url": BASE, "rows": n,
            "pulled_at": time.strftime("%Y-%m-%dT%H:%M:%S%z"), "fields": FIELDS}
    json.dump(info, open(os.path.join(OUT_DIR, "pull_info.json"), "w"), indent=1)
    print("wrote", out, n)


if __name__ == "__main__":
    main()
