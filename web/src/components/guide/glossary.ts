/**
 * Plain definitions for the jargon on the result page. No figures: every number a reader sees
 * stays on the page beside the word, read from the evidence API.
 */
export type TermKey = "state-value" | "estimate" | "range" | "valuation-date" | "comps" | "petition" | "notice-appeal" | "homestead";

export const GLOSSARY: Record<TermKey, { term: string; def: string }> = {
  "state-value": {
    term: "The state's value",
    def: "SDAT's full cash value: the market value Maryland's Department of Assessments and Taxation puts on the home at its valuation date. Your tax is a rate per $100 of the assessment built from it.",
  },
  estimate: {
    term: "Our estimate",
    def: "Second Look's independent model of the home's market value at the same date, built from public sales. It is not an appraisal.",
  },
  range: {
    term: "The 80% range",
    def: "The band our estimate usually lands in: in testing on sales the model never saw, about 8 in 10 true prices fell inside it.",
  },
  "valuation-date": {
    term: "Valuation date",
    def: "The date the state's value describes, set by the reassessment cycle. Sales are moved to this date before they are compared.",
  },
  comps: {
    term: "Nearby sales",
    def: "Arm's-length sales of similar nearby homes, chosen without looking at price and adjusted to the valuation date.",
  },
  petition: {
    term: "Petition for Review",
    def: "SDAT's route to ask for a review of the value outside the notice window. Part B shows whether it applies to this home and its date.",
  },
  "notice-appeal": {
    term: "Notice appeal",
    def: "The appeal you can file in the 45 days after a reassessment notice is mailed. Part B counts the days from your notice date.",
  },
  homestead: {
    term: "Homestead credit",
    def: "A separate Maryland credit that caps how fast the taxable assessment of an owner-occupied home can rise each year. Applying is separate from any appeal.",
  },
};

export const GLOSSARY_ORDER = Object.keys(GLOSSARY) as TermKey[];
