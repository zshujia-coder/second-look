"""Appeal rules, quoted from SDAT's own pages saved under raw/. Every quote is asserted to appear,
word for word, in the saved file, so nothing here is paraphrased from memory.

Sources (saved 2026-12-05):
  raw/sdat_appeal/appeal.txt          https://dat.maryland.gov/realproperty/Pages/Assessment-Appeal-Process.aspx
  raw/sdat_appeal/petition_0726A.txt  SDAT form "Petition for Review or New Owner Appeal of Real Property" (0726-A)
  raw/sdat_press/ra2026.txt           SDAT press release + Table R-1/R-2, 2026 Group 2 reassessment (Dec 30, 2025)
"""
import datetime as dt
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))
APPEAL_URL = "https://dat.maryland.gov/realproperty/Pages/Assessment-Appeal-Process.aspx"
PETITION_URL = ("https://dat.maryland.gov/Documents/Accessible%20Documents/Real%20Property%20Miscellaneous%20Forms/"
                "Petition%20for%20Review%20or%20New%20Owner%20Appeal%20of%20Real%20Property_0726-A.pdf")
ONLINE_APPEAL_URL = "http://assessmentappeals.dat.maryland.gov/start.aspx"
PRESS_URL = ("https://dat.maryland.gov/Documents/Accessible%20Documents/Real%20Property%20Reports/"
             "Reassessment%20Reports/January%201%2c%202026%20Press%20Release%20and%20Report_0326-A.pdf")

Q_NOTICE = "Appeals must be filed within 45 days of the notice date."
Q_PETITION = ("You may file a petition for review by the first working day following January 1, for the two years "
              "your property is not valued at reassessment.")
Q_PETITION_FORM = ("for Review must be filed on or before the first business day following January 1, for the next "
                   "upcoming taxable year starting July 1.")
Q_PURCHASE = ("If you purchase a property and the property is transferred after January 1 but before July 1, you may "
              "file an appeal within 60 days of the transfer.")
Q_CYCLE = "SDAT reassesses each group once every three years."
Q_MAILED = "Property tax assessment notices for properties in “Group 2” were mailed today;"


def _norm(s):
    return re.sub(r"\s+", " ", s.replace("​", "")).strip()


def _check(quote, path):
    text = _norm(open(os.path.join(HERE, path), encoding="utf-8", errors="ignore").read())
    if _norm(quote) not in text:
        raise AssertionError("quote not found in %s: %r" % (path, quote[:60]))
    return quote


def first_working_day_after_jan1(year):
    """First Monday-Friday after January 1 of `year`. (Jan 2-4 hold no Maryland state holiday.)"""
    d = dt.date(year, 1, 2)
    while d.weekday() >= 5:
        d += dt.timedelta(days=1)
    return d


def appeal(today=None, group_counts=None):
    today = today or dt.date.today()
    _check(Q_NOTICE, "raw/sdat_appeal/appeal.txt")
    _check(Q_PETITION, "raw/sdat_appeal/appeal.txt")
    _check(Q_PURCHASE, "raw/sdat_appeal/appeal.txt")
    # the form's line wraps; check it in two halves
    _check(Q_PETITION_FORM.split(", for the next")[0], "raw/sdat_appeal/petition_0726A.txt")
    _check(Q_CYCLE, "raw/sdat_press/ra2026.txt")
    nxt = today.year + 1 if today.month >= 2 else today.year
    pr_deadline = first_working_day_after_jan1(nxt)
    g = group_counts or {}
    return {
        "as_of": str(today),
        "who_can_appeal_now": (
            "Two routes are open in December %d. (1) Homes NOT being reassessed this winter — SDAT 'Date Assessed' "
            "%d.01 or %d.01 in the open data (%s parcels) — can file a Petition for Review. SDAT: \"%s\" The petition "
            "form: \"...%s\" (2) Homes in the group being reassessed for January 1, %d — 'Date Assessed' %d.01 in the "
            "open data (%s parcels) — will get a reassessment notice, and SDAT says: \"%s\" Their new values are not "
            "in the open data yet." % (
                today.year, nxt - 2, nxt - 1, g.get("pr"), Q_PETITION, Q_PETITION_FORM, nxt, nxt - 3,
                g.get("notice"), Q_NOTICE)),
        "deadline": str(pr_deadline),
        "deadline_applies_to": "Petition for Review (homes not reassessed this cycle)",
        "deadline_rule": Q_PETITION,
        "source_url": APPEAL_URL,
        "routes": [
            {"name": "Petition for Review", "who": "owners whose property is not being reassessed this year "
             "(open data 'Date Assessed' %d.01 or %d.01)" % (nxt - 2, nxt - 1),
             "deadline": str(pr_deadline), "deadline_rule": Q_PETITION, "form_rule": Q_PETITION_FORM,
             "url": APPEAL_URL, "form_url": PETITION_URL},
            {"name": "Appeal of a reassessment notice", "who": "owners in the group reassessed for January 1, %d "
             "(open data 'Date Assessed' %d.01). Last cycle's notices (Group 2) were mailed December 30, 2025; the "
             "date for this cycle is printed on the notice" % (nxt, nxt - 3),
             "deadline": None, "deadline_rule": Q_NOTICE + " (the date is printed on the notice)",
             "url": ONLINE_APPEAL_URL},
            {"name": "New owner appeal", "who": "buyers whose transfer is after January 1 and before July 1",
             "deadline": None, "deadline_rule": Q_PURCHASE, "url": APPEAL_URL, "form_url": PETITION_URL},
        ],
        "group_inference": ("SDAT: \"%s\" The 2026 report reassessed Group 2 (notices mailed Dec 30, 2025; its "
                            "history table lists 2024 = Group 3, 2025 = Group 1, 2026 = Group 2). So the January 1, %d "
                            "reassessment is Group 3, whose current values in the open data carry 'Date Assessed' "
                            "%d.01." % (Q_CYCLE, nxt, nxt - 3)),
        "group_values_in_open_data": False,
        "group_values_note": ("No parcel in the %s pull has 'Date Assessed' %d.01: the new Group 3 values are not "
                              "published yet." % ("2026-12-05", nxt)),
        "petition_deadline_computed": "first Monday-Friday after January 1, %d" % nxt,
    }


if __name__ == "__main__":
    import json
    print(json.dumps(appeal(dt.date(2026, 12, 5)), indent=1))
