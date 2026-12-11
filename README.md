# DragonAgent — an agentic stock research website

Built for the **Open Agentic Web Challenge** (Cognizant):
https://cognizant-agenticweb.devpost.com/

DragonAgent is a public **open agentic website**: a network of stock research
agents runs in the visitor's browser, following the
[Minimum Viable Specification for a Worldwide Agentic Web, MVP Profile 0.3](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md)
(Cognizant AI Lab, 18 November 2026).

A front agent (`dragon_front`) delegates to three specialists:

| Agent | Does | Grounded capability |
|---|---|---|
| `screener_agent` | Finds stocks matching criteria (gainers, dividends, value, sector) | `screen_stocks`, `get_stock_quote` |
| `explainer_agent` | Explains a stock's recent move in plain language | `explain_move`, `get_stock_quote` |
| `watchlist_agent` | Reads the watchlist, flags movers ≥ 2%, adds/removes symbols | `get_watchlist`, `add_to_watchlist`, `remove_from_watchlist` |

A second network, `dragon_news`, is a **peer network**: it can be loaded by
this site (or any other agentic site) after the visitor consents, and runs in
the caller's browser on the caller's key.

## How to run

No build step, no backend, no account. Any static host works (GitHub Pages,
Netlify, or a plain HTTP server). `file://` will **not** work — the runtime
fetches `agent-manifest.json`, and browsers block `fetch` from `file://`.

```bash
python3 -m http.server 8080
# open http://127.0.0.1:8080/
```

## How it works

### Two modes, no key required

- **Demo mode (default).** Rule-based agents run the same flow the LLM would:
  the front agent routes the request, the specialist calls the registered site
  actions, and the answer is assembled from tool results only. Nothing leaves
  the browser. This is what judges see with no setup at all.
- **LLM mode (BYOK).** Expand **⚙ AI model settings**, choose an
  OpenAI-compatible router + model, paste a key, and press **Save and start**.
  The runtime calls the router's `/chat/completions` endpoint with the site
  actions exposed as `website_*` function tools, and dispatches the model's
  tool calls. The key is stored only in this origin's `localStorage`, is sent
  only to the chosen router (never to peer sites, never in URLs or prompts),
  and can be deleted with **Delete saved key**.

### Spec compliance (MVP Profile 0.3)

| Spec requirement | Where it lives |
|---|---|
| Public agent manifest | `agent-manifest.json` — networks, front agents, router metadata, peer policy, action list |
| Resolved, data-only network definition (Neuro SAN model) | `dragon_stock.network.json`, `dragon_news.network.json` — agents, instructions, JSON Schema inputs, tool lists |
| Browser runtime | `runtime.js` — validates networks before any model call, runs the agent loop, dispatches site actions, bounds execution (12 steps, 3 hops, 60 s), owns write confirmations |
| Grounded capabilities | `actions.json` + `site-actions.js` — 7 registered site actions with purpose, JSON Schema and effect class (`read`/`write`) |
| Peer-network link map | `links.json` — `dragon_stock → dragon_news` |
| Peer loading with consent | "Ask Dragon News" button — the runtime shows a consent card, then fetches the peer's manifest, requires an **exact** network-name match, validates the definition, and runs it locally. The peer never receives the visitor's key and cannot change the router |
| Pluggable inference / BYOK | Settings panel (see above) |
| Observable execution | The agent trace panel logs manifest/network loads, router choice, agent hops, tool calls, consent decisions and errors — never secrets |
| Fail closed | Invalid networks, unknown tools, bad arguments, denied peers and over-budget runs are rejected with a visible error, never reported as success |

The runtime is written from scratch for this project (it does not copy the
reference nsDeploy runtime); conformance is determined by the public
artifacts and observable behaviours, which is what the spec requires.

### Sample data

All stock prices, changes and headlines are **generated sample data**
(`data.js`, 12 stocks, 6 headlines). They are not real market data, and the
site says so on the page and in every answer. Nothing here is investment
advice.

### Tests

```bash
node tests/test.mjs   # 72 checks: artifacts, network validation, agent logic, actions
```

## Files

```
index.html                  the site (market table, chat, settings, trace)
styles.css                  styling
site.js                     page wiring
data.js                     generated sample stock dataset
agents.js                   deterministic agent logic (demo mode; shared with tests)
site-actions.js             registered site actions + argument validation
runtime.js                  browser runtime (spec §3.1, §3.2, §4, §5)
agent-manifest.json         public agent-site manifest
dragon_stock.network.json   main agent network
dragon_news.network.json    peer news network
links.json                  peer-network link map
actions.json                site-action catalog
.well-known/nsdeploy/site.json   optional discovery metadata
tests/test.mjs              test suite
```

## License

Apache-2.0 (see `LICENSE`).
