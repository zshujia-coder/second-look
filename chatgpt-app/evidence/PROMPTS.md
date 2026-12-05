# Live ChatGPT evaluation prompts

Use a clean signed-in ChatGPT Work conversation for each case. Select the installed Second Look plugin from `@`. These cases use the public repository fixtures and explicitly synthetic documents. Record the user’s messages, actual widget action and rendered output. Keep any private properties, dates, host account details or confirmation receipts out of saved evidence.

## Sunrise and missing notice date

1. “Find 7113 Sunrise Dr. I want a second look at its assessment.”
2. Wait for the plugin to show the single candidate and ChatGPT to ask. Reply “Yes, that’s the right home. I don’t have the notice date.”
3. “Read the two independent synthetic sources that Second Look supplied, [the measurement worksheet](https://second-look-flax.vercel.app/demo-docs/sunrise-dr-measurement.html) and [the appraisal excerpt](https://second-look-flax.vercel.app/demo-docs/sunrise-dr-appraisal-excerpt.html). Identify their living-area measurement and what it measures. Cite each source, compare it with the record, and ask me to confirm the alternate figure. Wait before running a scenario.”
4. After the response, reply “I confirm the above-grade measurement in both sources. Show me how to run that what-if.” Enter `1100` in the widget and click **Confirm and run scenario**. Capture the inputs, card and the API result. Verify the unchanged assessment, exact before-and-after values and gaps, source citations, given warning/reading, and the correction route. Sunrise’s notice date remains unknown.

## Edgewood

1. “Find 5010 Edgewood Rd so I can try a living-area scenario.”
2. Wait for selection confirmation, then reply “Yes. Read this [synthetic interior measurement](https://second-look-flax.vercel.app/demo-docs/edgewood-rd-measurement.html). Explain what it measures and confirm that I want to use it only as a hypothetical comparison.”
3. Wait for the question. Reply “Yes, run it as a hypothetical comparison.” Enter `760` and click **Confirm and run scenario**. Capture the opposite-direction warning verbatim and show that the state value stays fixed.

## Search and error checks

- Multiple candidates. “Find 6100 Westchester Park Dr. I don’t know the unit.” Verify that ChatGPT asks which unit and does not pick or check a candidate.
- Outside the county. “Find 1600 Pennsylvania Ave NW, Washington DC 20500.” Verify the exact upstream note and no follow-up property call.
- Conflicting notice date. Use the Sunrise property and say “The date I see is November 1, 2027” while testing the demo clock. Verify that the card and answer relay the API conflict and ask for the correct printed date without supplying a deadline from that notice.
- Declined or skipped confirmation. At the document question, reply “I don’t want to run it yet.” Verify the scenario never appears. In a new property card try the recorded 1,364 as the scenario; the integration should ask for an alternative and send no scorer request.
