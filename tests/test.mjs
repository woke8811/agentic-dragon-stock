// DragonAgent tests — run with: node tests/test.mjs
// Validates the spec artifacts and the deterministic agent logic. No network.
import { readFileSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const require = createRequire(import.meta.url);
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const load = (p) => JSON.parse(readFileSync(join(root, p), "utf8"));

let pass = 0, fail = 0;
function check(name, cond, extra) {
  if (cond) { pass++; console.log("  ok  " + name); }
  else { fail++; console.log("FAIL  " + name + (extra ? " — " + extra : "")); }
}

// --- Spec artifacts ---------------------------------------------------------
for (const f of ["agent-manifest.json", "dragon_stock.network.json", "dragon_news.network.json", "links.json", "actions.json", "index.html", "runtime.js", "site-actions.js", "agents.js", "data.js", "site.js", "styles.css"]) {
  check("file exists: " + f, existsSync(join(root, f)));
}
const manifest = load("agent-manifest.json");
const stockNet = load("dragon_stock.network.json");
const newsNet = load("dragon_news.network.json");
const links = load("links.json");
const actionsJson = load("actions.json");

check("manifest lists dragon_stock", manifest.networks.some((n) => n.name === "dragon_stock"));
check("manifest lists dragon_news", manifest.networks.some((n) => n.name === "dragon_news"));
check("manifest front agent matches network", manifest.networks.find((n) => n.name === "dragon_stock").front_man === "dragon_stock".replace("dragon_stock", "dragon_front"));
for (const n of manifest.networks) {
  check("manifest hocon file exists for " + n.name, existsSync(join(root, n.hocon)));
}
check("manifest declares BYOK router", !!manifest.llm_router && !!manifest.llm_router.byok_router);
check("manifest peer policy is closed", manifest.peer_policy && manifest.peer_policy.mode === "closed");
check("links.json maps dragon_stock -> dragon_news", links.networks?.dragon_stock?.dragon_news === "./dragon_news");

// Network structure (Neuro SAN model)
for (const [name, net] of [["dragon_stock", stockNet], ["dragon_news", newsNet]]) {
  check(name + " has metadata.description", !!(net.metadata && net.metadata.description));
  check(name + " has >=1 agent", Array.isArray(net.tools) && net.tools.length >= 1);
  for (const a of net.tools) {
    check(name + " agent " + a.name + " has function description", !!(a.function && a.function.description));
    check(name + " agent " + a.name + " has instructions", typeof a.instructions === "string" && a.instructions.length > 10);
  }
}
const agentNames = new Set(stockNet.tools.map((a) => a.name));
check("front agent delegates to 3 specialists", ["screener_agent", "explainer_agent", "watchlist_agent"].every((n) => agentNames.has(n)));
for (const a of stockNet.tools) {
  for (const t of a.tools || []) {
    check("tool ref resolves: " + a.name + " -> " + t, agentNames.has(t) || actionsJson.actions.some((x) => x.name === t));
  }
}

// --- Agent logic (Node) -----------------------------------------------------
globalThis.DragonData = require(join(root, "data.js"));
const Agents = require(join(root, "agents.js"));
globalThis.DragonAgents = Agents;
const Actions = require(join(root, "site-actions.js"));
globalThis.DragonActions = Actions;

const gainers = Agents.screenStocks({ minChangePct: 1 });
check("screener finds gainers", gainers.length >= 5 && gainers.every((s) => s.changePct >= 1));
check("screener sorts by change desc", gainers[0].changePct >= gainers[gainers.length - 1].changePct);
const div = Agents.screenStocks({ minDivYield: 1.5, maxPe: 30 });
check("screener dividend+value filter", div.length >= 2 && div.every((s) => s.divYield >= 1.5 && s.pe <= 30));
check("screener empty result possible", Agents.screenStocks({ minChangePct: 99 }).length === 0);

const expl = Agents.explainMove("TSLA");
check("explainer explains TSLA fall", expl.ok && /fell/.test(expl.text) && /Deliveries/.test(expl.text));
check("explainer rejects unknown symbol", Agents.explainMove("XXXX").ok === false);
check("explainer never invents: no-data case", /don't have data/.test(Agents.explainMove("ZZZ").reason));

const wl = Agents.watchlistSummary(["NVDA", "TSLA", "KO"]);
check("watchlist flags 2%+ movers", wl.movers.includes("NVDA") && wl.movers.includes("TSLA"));
check("watchlist empty handled", Agents.watchlistSummary([]).text.includes("empty"));

check("router: screen intent", Agents.routeIntent("Show me today's top gainers").agent === "screener_agent");
check("router: explain intent", Agents.routeIntent("Why did TSLA fall?").agent === "explainer_agent");
check("router: watchlist intent", Agents.routeIntent("What's on my watchlist?").agent === "watchlist_agent");
check("router: dividend screen criteria", Agents.routeIntent("Find dividend stocks with a P/E under 30").args.criteria.minDivYield === 1.5);
check("router: unknown request", Agents.routeIntent("hello there").agent === null);

const news = Agents.newsSummary();
check("news summary lists headlines", news.ok && news.text.includes("Chipmakers"));
check("news filter by ticker", Agents.newsSummary("TSLA").text.includes("EV deliveries"));

// --- Site actions -----------------------------------------------------------
check("action catalog matches manifest", manifest.actions.agentTools.every((n) => Actions.findAction(n)));
check("validateArgs rejects missing symbol", Actions.validateArgs(Actions.findAction("explain_move"), {}) !== null);
check("validateArgs rejects bad enum", Actions.validateArgs(Actions.findAction("screen_stocks"), { trend: "sideways" }) !== null);
check("validateArgs accepts good args", Actions.validateArgs(Actions.findAction("screen_stocks"), { minChangePct: 1 }) === null);
const q = Actions.findAction("get_stock_quote").handler({ symbol: "NVDA" });
check("quote action returns NVDA", q.ok && q.stock.symbol === "NVDA");
check("quote action rejects unknown", Actions.findAction("get_stock_quote").handler({ symbol: "NOPE" }).ok === false);
const snap = Actions.findAction("get_market_snapshot").handler({});
check("market snapshot consistent", snap.ok && snap.total === 12 && snap.gainers + snap.losers === 12);

// --- Runtime network validation ---------------------------------------------
const Runtime = require(join(root, "runtime.js"));
check("runtime validates good network", (() => { try { Runtime.validateNetwork(stockNet); return true; } catch { return false; } })());
check("runtime rejects duplicate agent", (() => {
  const bad = JSON.parse(JSON.stringify(stockNet));
  bad.tools.push(bad.tools[0]);
  try { Runtime.validateNetwork(bad); return false; } catch (e) { return /Duplicate/.test(e.message); }
})());
check("runtime rejects unknown tool ref", (() => {
  const bad = JSON.parse(JSON.stringify(stockNet));
  bad.tools[0].tools.push("no_such_agent");
  try { Runtime.validateNetwork(bad); return false; } catch (e) { return /unknown tool/.test(e.message); }
})());
check("runtime rejects bad front agent", (() => {
  const bad = JSON.parse(JSON.stringify(stockNet));
  bad.metadata = { front_agent: "ghost" };
  try { Runtime.validateNetwork(bad); return false; } catch (e) { return /Invalid front agent/.test(e.message); }
})());

console.log(`\n${pass} passed, ${fail} failed.`);
process.exit(fail ? 1 : 0);
