# Second Look for ChatGPT

This standalone, read-only MCP server calls the deployed Second Look HTTP API. The ChatGPT card uses the website’s existing `card@1` renderer. The surrounding form provides the explicit user action that starts a scenario.

**Explore the evidence** opens a 2D comparison of the two model ranges and a rotatable view of nearby sales with a top-down option. The explorer shows the API’s exact endpoints and gaps, with interactive provenance for each recorded sale. [Visual design and inspiration](evidence/VISUAL_DESIGN.md)

## Local development

From `chatgpt-app/`, run `npm ci`, `npm run build`, `npm test`, and `npm start`. The Streamable HTTP endpoint is `http://127.0.0.1:8787/mcp`. Set `SL_DEMO_TODAY=2026-12-05` **before starting the server** to reproduce the repository fixtures, then run `npm run test:live` in a second terminal. `SL_MCP_URL` overrides the endpoint for that test. Keep `SL_DEMO_TODAY` unset for real-time routing.

`find_home` returns `{ search }`. `check_home` returns `{ evidence, scenario: null }` and a short-lived, signed receipt available only to the widget. `test_living_area` is an app-only tool with the two documented inputs. It requires the receipt via MCP request metadata. The widget sends it only after a user submits the form. The server binds it to the chosen account, current recorded area, ZIP and confirmed route dates. A missing, invalid or stale receipt and a request for the unchanged recorded area return a message without contacting `/api/scenario`. The expiry is 15 minutes. Reopen the home to refresh it.

For the demo accounts, the app reads only the two fixed public Sunrise documents and the Edgewood interior measurement. It supplies the relevant source table fields and cited URLs to ChatGPT, omitting room dimensions, the surrounding answer paragraphs and prefilled scenario links. ChatGPT explains which measurement the sources support and asks the user to confirm. The human enters the confirmed value in the card. The model never receives the widget receipt. The integration does not persist tool inputs or evidence. Hosting providers and the upstream website can still log requests, and normal ChatGPT data controls apply to chat content.

## Deploy the MCP service and connect it

Use the `chatgpt-app/` directory and a dedicated Vercel project. `SL_CONFIRMATION_SECRET` must be a strong, deployment-wide secret, such as 32 random bytes. Set it through Vercel and keep its value out of committed files. `SL_DEMO_TODAY` is optional for a dedicated demo deployment. Build and deploy from this directory. Keep the website’s Vercel project separate.

In signed-in ChatGPT on the web, open **Plugins**, choose **+**, then **Add custom MCP server**. Set the name to Second Look, enter the HTTPS service URL ending in `/mcp`, and choose **No authentication** for this read-only prototype. Review the risk disclosure and create and install the plugin. In a fresh Work chat, select `@Second Look` and follow the prompts in [evidence/PROMPTS.md](evidence/PROMPTS.md). A host that does not forward widget metadata, or does not support MCP Apps UI, cannot start the scenario. Test the click in the intended ChatGPT account before recording. [OpenAI plugin testing guide](https://developers.openai.com/plugins/deploy/connect-chatgpt)

The GitHub integration report tracks observed site and ChatGPT results. The known upstream date bug needs Claude’s fix before this is suitable as a general filing navigator.
