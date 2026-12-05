import { App } from "@modelcontextprotocol/ext-apps";
import { createEvidenceExplorer } from "./evidence-visuals.js";

const receiptKey = "second-look/confirmation-receipt";
const container = document.getElementById("second-look-card");
const form = document.getElementById("second-look-confirm");
const input = document.getElementById("second-look-area");
const status = document.getElementById("second-look-status");
const confirm = form.querySelector("button");
const card = window.SecondLookCard;
const app = new App({ name: "Second Look card", version: "1.0.0" });
const showExplorer = createEvidenceExplorer(document.getElementById("second-look-explorer"));
let account;
let receipt;
let pending = false;
let lastScenario = window.openai?.widgetState?.secondLookScenario;

function isCurrent(scenario, evidence) {
  return scenario?.ok === true && scenario.acct === evidence?.parcel?.acct &&
    scenario.model_version === evidence.model_version && scenario.data_vintage === evidence.data_vintage &&
    scenario.state_value.full_cash_value === evidence.valuation?.state_full_cash_value &&
    scenario.val_date === evidence.valuation?.val_date;
}

function show(result) {
  const data = result?.structuredContent;
  if (!data) return;
  if (!card) {
    container.textContent = "The Second Look card could not load. Try opening the result again.";
    return;
  }
  const scenario = data.scenario ?? (isCurrent(lastScenario, data.evidence) ? lastScenario : null);
  card.render(container, data.evidence && scenario ? { evidence: data.evidence, scenario } : data);
  showExplorer(data.evidence, scenario);
  const nextReceipt = result._meta?.[receiptKey];
  if (data.search || (data.evidence?.parcel?.acct && data.evidence.parcel.acct !== account)) {
    account = undefined;
    receipt = undefined;
    input.value = "";
    form.hidden = true;
  }
  if (nextReceipt) {
    account = data.evidence.parcel.acct;
    receipt = nextReceipt;
    form.hidden = false;
  }
  if (scenario?.ok) form.hidden = true;
}

function showLegacy() {
  const host = window.openai;
  if (!host?.toolOutput) return;
  const response = host.toolResponseMetadata;
  const hidden = response?.mcp_tool_result?._meta ?? response?.call_tool_result?._meta ?? response;
  show({ structuredContent: host.toolOutput, _meta: hidden });
}

card?.fromOpenAI(container);
showLegacy();
window.addEventListener("openai:set_globals", showLegacy);
app.ontoolresult = show;
const connected = app.connect().then(() => true, () => false);

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!event.isTrusted || !account || !receipt || pending) return;
  const digits = input.value.replaceAll(",", "");
  const livingArea = Number(digits);
  if (!/^\d+$/.test(digits) || !Number.isInteger(livingArea) || livingArea < 300 || livingArea > 12_000) {
    status.textContent = "Enter a whole number from 300 to 12,000 square feet.";
    return;
  }
  pending = true;
  confirm.disabled = true;
  status.textContent = "Running the confirmed scenario…";
  try {
    if (!(await connected)) throw new Error("The ChatGPT app connection was unavailable.");
    const result = await app.callServerTool({
      name: "test_living_area",
      arguments: { acct: account, living_area_sqft: livingArea },
      _meta: { [receiptKey]: receipt },
    });
    if (!result.structuredContent) throw new Error("The tool returned no result.");
    const { evidence, scenario } = result.structuredContent;
    if (scenario?.ok) lastScenario = scenario;
    show(result);
    status.textContent = scenario?.ok ? "Scenario complete." : scenario?.message ?? "The scenario could not run.";
    if (scenario?.ok) {
      window.openai?.setWidgetState?.({ secondLookScenario: scenario });
      await app.updateModelContext({ structuredContent: { evidence, scenario } }).catch(() => {});
    }
  } catch {
    status.textContent = "The ChatGPT connection could not run this scenario. Reopen the property card and try again.";
  } finally {
    pending = false;
    confirm.disabled = false;
  }
});
