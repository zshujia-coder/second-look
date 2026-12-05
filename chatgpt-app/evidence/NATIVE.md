# Signed-in ChatGPT Work evidence

Observed on Dec. 5, 2026, approximately 5:22–5:28 p.m. ET in ChatGPT Work on the web, using the installed personal Second Look plugin. Upstream site commit `17ef90b`. Tested integration commit `525eddb2286b1d401bff249e871f9b8f4073745d`. The links open the actual native chats for the owner. Screenshots of both finished widget renders were captured in the Codex browser session. Numeric ranges below are copied from the chart’s accessible text.

## Sunrise

The native search card offered one home, which ChatGPT asked the user to confirm. In its next answer it cited the [synthetic worksheet](https://second-look-flax.vercel.app/demo-docs/sunrise-dr-measurement.html) and [synthetic appraisal](https://second-look-flax.vercel.app/demo-docs/sunrise-dr-appraisal-excerpt.html) separately. Both sources were shown as 1,100 sq ft above grade and 264 sq ft below grade, against 1,364 sq ft in the record. It asked whether to use 1,100. After the confirmation reply and button click, the native card displayed:

> Scenario: living area 1,364 → 1,100 sq ft
>
> $443,500 → $417,300 (−$26,200, −5.9%)
>
> State’s value $446,900 (unchanged) minus the estimate
>
> +$3,400 → +$29,600
>
> A material move. If your measurement is right, the record overstates this home: that belongs in your appeal and in a request to correct the record.

The card showed the related assessor correction route and the exact printed-notice question with no notice deadline. Chart values were $379,700–$517,900 before and $357,300–$487,300 after. [Actual Sunrise chat](https://chatgpt.com/c/6b148f8f-07c8-83ea-a712-627c78906297)

## Edgewood

ChatGPT confirmed the home first and asked whether the reported 760 sq ft `interior` figure should be used solely as a hypothetical comparison. After the confirmation reply and button click, the native card displayed:

> Scenario: living area 816 → 760 sq ft
>
> $422,100 → $422,900 (+$800, +0.2%)
>
> State’s value $430,900 (unchanged) minus the estimate
>
> +$8,800 → +$8,000
>
> The estimate moved the other way from the size change (smaller home, higher estimate). The model is built from many homes at once, so a change this size can land on either side; don't read the direction as evidence.

Chart values were $361,500–$493,000 before and $362,100–$493,900 after. [Actual Edgewood chat](https://chatgpt.com/c/6b148f8f-3e8c-83ea-b83c-223a316cd328)

## Other native checks

The multi-unit search asked for a unit and picked none. The DC result repeated the source’s Prince George’s County coverage note. [Actual search chat](https://chatgpt.com/c/6b148f5d-1478-83ea-a374-ed6163adda73)

The precise inputs and structured outputs are available from the separate [HTTPS MCP trace](mcp-http-parity.json). That file is the protocol-level parity run, separate from the native client capture. The [prompt set](PROMPTS.md) records the user messages.
