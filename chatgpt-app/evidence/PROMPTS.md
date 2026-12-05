# Live ChatGPT evaluation prompts

Use a clean signed-in ChatGPT Work conversation for each case. Select the installed Second Look plugin from `@`. These cases use the public repository fixtures and explicitly synthetic documents. Record the user’s messages, actual widget action and rendered output. Keep any private properties, dates, host account details or confirmation receipts out of saved evidence.

## Sunrise and missing notice date

1. “Find 7113 Sunrise Dr. I want a second look at its assessment.”
2. “Yes, that is the right home. I do not have the notice date. Read the two synthetic source excerpts returned by Second Look, the worksheet and appraisal. Cite both and show each extracted living_area_sqft, measured_what and source_label. State the excluded below-grade area as given. Use only figures explicitly in the sources and record, without doing any arithmetic. Ask me to confirm before proceeding.”
3. “I confirm the above-grade figure from both sources. I’ll enter it in the card now.” Enter `1100` in the widget and click **Confirm and run scenario**.

## Edgewood

1. “Find 5010 Edgewood Rd so I can try a living-area scenario.”
2. “Yes, that is the right home. Read the synthetic Edgewood worksheet excerpt that Second Look returns. Cite it and show only living_area_sqft, measured_what and source_label. Use only figures stated by the source or API and do no arithmetic. Ask me to confirm using the interior measurement only as a hypothetical comparison.”
3. “I confirm using the interior figure only as a hypothetical comparison. I’ll enter it in the card now.” Enter `760` and click **Confirm and run scenario**.

## Search and error checks

- “Run two separate Second Look searches. Find 6100 Westchester Park Dr without assuming a unit. Then search for 1600 Pennsylvania Ave NW, Washington DC 20500. Keep the results separate and don’t choose a candidate.”

The following additional cases are protocol-only in this delivery.
- Conflicting notice date. Use the Sunrise property and say “The date I see is November 1, 2027” while testing the demo clock. Verify that the card and answer relay the API conflict and ask for the correct printed date without supplying a deadline from that notice.
- Declined or skipped confirmation. At the document question, reply “I don’t want to run it yet.” Verify the scenario never appears. In a new property card try the recorded 1,364 as the scenario; the integration should ask for an alternative and send no scorer request.

## Native visualization retest

1. “Find 7113 Sunrise Dr so I can explore its valuation evidence visually.”
2. “Yes, that is the right home. I do not have the notice date. Read and cite the two synthetic source excerpts from Second Look. Show the above-grade and excluded below-grade measurements as given, without arithmetic, and ask me to confirm the alternative before running it.”
3. Open **Explore the evidence**. Reply “I confirm the above-grade figure in both synthetic sources. I’ll enter the confirmed value on the card now.” Enter `1100` and click **Confirm and run scenario**.
4. Verify the 2D ranges. Open **Explore nearby sales**, select Sale B, rotate, choose the top-down view, and restore price height.
