// DragonAgent runtime — a small, self-contained browser runtime for the
// Open Agentic Web MVP Profile 0.3. It does NOT copy the reference runtime;
// it implements the same public artifacts and observable behaviours:
//   - loads agent-manifest.json, validates the resolved network JSON
//     (duplicate/missing agents, invalid front agent, unresolvable tools
//     are rejected before any model call — spec §3.1)
//   - runs the front agent and delegates to internal agents
//   - translates registered site actions into model-visible tools
//     (website_*), validates arguments, and owns confirmation for writes
//   - bounds execution (max steps, max agent hops, elapsed-time cap)
//   - loads a peer network only after explicit user consent, runs it in
//     this browser on the caller's router, and never sends the user's key
//     to the peer origin (spec §3.2, §4)
//   - BYOK: the key lives in origin-scoped localStorage, is attached only
//     to model requests, and is deletable. Demo mode needs no key at all.
(function (global) {
  "use strict";

  var MAX_STEPS = 12;
  var MAX_HOPS = 3;
  var TIME_BUDGET_MS = 60000;
  var SETTINGS_KEY = "dragonagent.llm.v1";
  var CONSENT_KEY = "dragonagent.consent.v1";

  var manifest = null;
  var networks = {};          // name -> network definition
  var settings = loadSettings();
  var traceLog = [];

  function loadSettings() {
    try {
      var raw = global.localStorage && global.localStorage.getItem(SETTINGS_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) { /* ignore */ }
    return { mode: "demo", baseUrl: "https://api.openai.com/v1", model: "gpt-4o-mini", apiKey: "" };
  }
  function saveSettings() {
    try { global.localStorage && global.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (e) { /* ignore */ }
  }
  function deleteSettings() {
    settings = { mode: "demo", baseUrl: "https://api.openai.com/v1", model: "gpt-4o-mini", apiKey: "" };
    try { global.localStorage && global.localStorage.removeItem(SETTINGS_KEY); } catch (e) { /* ignore */ }
  }

  // --- Trace (observable execution, spec §5): never logs secrets. ----------
  function trace(kind, text) {
    var entry = { time: new Date().toISOString().slice(11, 19), kind: kind, text: text };
    traceLog.push(entry);
    if (typeof document !== "undefined") {
      var el = document.getElementById("trace-log");
      if (el) {
        var div = document.createElement("div");
        div.className = "trace-" + kind;
        div.textContent = "[" + entry.time + "] " + kind + ": " + text;
        el.appendChild(div);
        el.scrollTop = el.scrollHeight;
      }
    }
    return entry;
  }

  // --- Validation (spec §3.1: reject malformed networks first) -------------
  function validateNetwork(def) {
    if (!def || typeof def !== "object") throw new Error("Network definition is not an object.");
    if (!Array.isArray(def.tools) || !def.tools.length) throw new Error("Network has no agents (tools).");
    var names = {};
    def.tools.forEach(function (a) {
      if (!a.name) throw new Error("An agent has no name.");
      if (names[a.name]) throw new Error("Duplicate agent name: " + a.name);
      names[a.name] = true;
      if (!a.function || !a.function.description) throw new Error("Agent " + a.name + " has no function description.");
      if (a.instructions !== undefined && typeof a.instructions !== "string") throw new Error("Agent " + a.name + " instructions must be text.");
    });
    var front = def.metadata && def.metadata.front_agent;
    var frontName = (def.tools[0] && def.tools[0].name);
    // Front agent is the first declared agent unless metadata says otherwise.
    if (front && !names[front]) throw new Error("Invalid front agent: " + front);
    def.tools.forEach(function (a) {
      (a.tools || []).forEach(function (t) {
        if (typeof t !== "string") throw new Error("Agent " + a.name + " has a non-string tool reference.");
        if (t.indexOf("http") === 0) return; // peer-network URL, resolved at call time
        if (!names[t] && !global.DragonActions.findAction(t)) {
          throw new Error("Agent " + a.name + " references unknown tool/agent: " + t);
        }
      });
    });
    return { frontAgent: front || frontName, agentNames: Object.keys(names) };
  }

  function loadManifest() {
    return fetch("./agent-manifest.json").then(function (r) {
      if (!r.ok) throw new Error("Could not load agent-manifest.json (HTTP " + r.status + ").");
      return r.json();
    }).then(function (m) {
      manifest = m;
      if (!Array.isArray(m.networks) || !m.networks.length) throw new Error("Manifest lists no networks.");
      trace("manifest", "Loaded agent-manifest.json: " + m.networks.map(function (n) { return n.name; }).join(", "));
      return m;
    });
  }

  function loadNetwork(name) {
    if (networks[name]) return Promise.resolve(networks[name]);
    var ensure = manifest ? Promise.resolve(manifest) : loadManifest();
    return ensure.then(function () {
    var entry = (manifest.networks || []).filter(function (n) { return n.name === name; })[0];
    if (!entry) return Promise.reject(new Error("No network named '" + name + "' in the manifest."));
    return fetch(entry.hocon).then(function (r) {
      if (!r.ok) throw new Error("Could not load network " + name + " (HTTP " + r.status + ").");
      return r.json();
    }).then(function (def) {
      var info = validateNetwork(def);
      def._frontAgent = info.frontAgent;
      networks[name] = def;
      trace("network", "Validated network '" + name + "' — front agent: " + info.frontAgent + ", agents: " + info.agentNames.join(", "));
      return def;
    });
    });
  }

  // --- Site-action dispatch (spec §3.1) ------------------------------------
  function dispatchAction(name, args, opts) {
    opts = opts || {};
    var action = global.DragonActions.findAction(name);
    if (!action) return Promise.reject(new Error("Unknown site action: " + name));
    var err = global.DragonActions.validateArgs(action, args);
    if (err) return Promise.reject(new Error("Invalid arguments for " + name + ": " + err));
    trace("tool", "website_" + name + " " + JSON.stringify(args || {}));
    if (action.effect === "write" && !opts.confirmed) {
      return askConfirm("Agent wants to " + (name === "add_to_watchlist" ? "add " : "remove ") +
        (args.symbol || "") + (name === "add_to_watchlist" ? " to" : " from") + " your watchlist.")
        .then(function (ok) {
          if (!ok) { trace("tool", "website_" + name + " cancelled by visitor — nothing changed."); return { status: "cancelled" }; }
          return runAction(action, name, args);
        });
    }
    return Promise.resolve(runAction(action, name, args));
  }

  function runAction(action, name, args) {
    try {
      var result = action.handler(args || {});
      if (result && result.ok === false) return { status: "succeeded", ok: false, reason: result.reason };
      return { status: "succeeded", ok: true, result: result };
    } catch (e) {
      return { status: "error", message: String(e && e.message || e) };
    }
  }

  function askConfirm(message) {
    return new Promise(function (resolve) {
      if (typeof document === "undefined") return resolve(false);
      var dlg = document.getElementById("confirm-dialog");
      var msg = document.getElementById("confirm-message");
      var yes = document.getElementById("confirm-yes");
      var no = document.getElementById("confirm-no");
      msg.textContent = message;
      dlg.classList.remove("hidden");
      function done(v) {
        dlg.classList.add("hidden");
        yes.removeEventListener("click", onYes);
        no.removeEventListener("click", onNo);
        resolve(v);
      }
      function onYes() { done(true); }
      function onNo() { done(false); }
      yes.addEventListener("click", onYes);
      no.addEventListener("click", onNo);
    });
  }

  // --- Demo mode: rule-based front agent -----------------------------------
  // No LLM call. The front agent routes to a specialist, which calls the
  // same site actions the LLM would call. Trace shows every hop.
  function runDemoMode(userText) {
    var started = Date.now();
    var route = global.DragonAgents.routeIntent(userText);
    trace("agent", "dragon_front received request (demo mode).");
    var hops = 0;
    function step() {
      if (Date.now() - started > TIME_BUDGET_MS) return Promise.reject(new Error("Execution budget exceeded (60s)."));
      if (hops++ > MAX_HOPS) return Promise.reject(new Error("Agent hop limit reached."));
      if (!route.agent) {
        return Promise.resolve("I can screen stocks, explain why a stock moved, or check your watchlist. Try one of the sample questions below.");
      }
      trace("agent", "dragon_front → " + route.agent + " (" + route.reason + ").");
      if (route.agent === "screener_agent") {
        return dispatchAction("screen_stocks", { criteria: route.args.criteria }).then(function (r) {
          if (r.status !== "succeeded" || !r.ok) return "I couldn't run the screen: " + (r.reason || r.message || "unknown error");
          var list = r.result.results;
          if (!list.length) return "No stocks in the sample data match those criteria. Try loosening one — e.g. drop the P/E limit.";
          var lines = list.map(function (s) {
            return s.symbol + " — " + s.name + ", " + global.DragonAgents.fmtMoney(s.price) +
              " (" + global.DragonAgents.fmtPct(s.changePct) + "), P/E " + s.pe + ", yield " + s.divYield + "%";
          });
          return "Top matches (sample data, most-moved first):\n" + lines.join("\n") +
            "\n\nSample data only — not investment advice.";
        });
      }
      if (route.agent === "explainer_agent") {
        return dispatchAction("explain_move", { symbol: route.args.symbol }).then(function (r) {
          if (r.status !== "succeeded" || !r.ok) return "I couldn't explain that: " + (r.reason || r.message || "unknown error");
          return r.result.text;
        });
      }
      if (route.agent === "watchlist_agent") {
        var t = (userText || "").toLowerCase();
        var sym = route.args.symbol;
        if (/add/.test(t) && sym) {
          return dispatchAction("add_to_watchlist", { symbol: sym }).then(function (r) {
            if (r.status === "cancelled") return "OK — nothing changed, " + sym + " was not added.";
            if (!r.ok) return "Couldn't add it: " + (r.reason || "");
            return sym + " added to your watchlist. " + global.DragonAgents.watchlistSummary(r.result.watchlist).text;
          });
        }
        if (/remove/.test(t) && sym) {
          return dispatchAction("remove_from_watchlist", { symbol: sym }).then(function (r) {
            if (r.status === "cancelled") return "OK — nothing changed, " + sym + " stays on the watchlist.";
            if (!r.ok) return "Couldn't remove it: " + (r.reason || "");
            return sym + " removed. " + global.DragonAgents.watchlistSummary(r.result.watchlist).text;
          });
        }
        return dispatchAction("get_watchlist", {}).then(function (r) {
          return r.ok ? r.result.text : "Couldn't read the watchlist.";
        });
      }
      return Promise.resolve("I couldn't route that request.");
    }
    return step();
  }

  // --- LLM mode: OpenAI-compatible chat completions with tools --------------
  function llmToolsFor(def) {
    var tools = [];
    global.DragonActions.ACTIONS.forEach(function (a) {
      tools.push({ type: "function", function: {
        name: "website_" + a.name, description: a.purpose,
        parameters: a.inputSchema
      }});
    });
    return tools;
  }

  function callLLM(messages, def) {
    if (!settings.apiKey) return Promise.reject(new Error("No API key saved. Add one in AI model settings, or switch back to demo mode."));
    var url = settings.baseUrl.replace(/\/$/, "") + "/chat/completions";
    trace("router", "Model call → " + settings.baseUrl + " (model: " + settings.model + "). Key is sent only to this router.");
    return fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": "Bearer " + settings.apiKey },
      body: JSON.stringify({
        model: settings.model,
        messages: messages,
        tools: llmToolsFor(def),
        tool_choice: "auto",
        temperature: 0.2
      })
    }).then(function (r) {
      if (!r.ok) throw new Error("Model request failed (HTTP " + r.status + "). Check the key, base URL and model.");
      return r.json();
    }).then(function (data) {
      var choice = data.choices && data.choices[0];
      if (!choice) throw new Error("Model returned no choices.");
      return choice.message;
    });
  }

  function runLLMMode(userText, def) {
    var started = Date.now();
    var front = def.tools[0];
    var system = (front.instructions || "").replace("{site_name}", "DragonAgent")
      .replace("{grounding_rules}", (def.commondefs && def.commondefs.replacement_strings && def.commondefs.replacement_strings.grounding_rules) || "");
    var messages = [
      { role: "system", content: system },
      { role: "user", content: userText }
    ];
    var steps = 0;
    function loop() {
      if (steps++ >= MAX_STEPS) return Promise.reject(new Error("Step limit reached (" + MAX_STEPS + ")."));
      if (Date.now() - started > TIME_BUDGET_MS) return Promise.reject(new Error("Execution budget exceeded (60s)."));
      trace("agent", "dragon_front → model (step " + steps + ").");
      return callLLM(messages, def).then(function (msg) {
        messages.push(msg);
        var calls = msg.tool_calls || [];
        if (!calls.length) {
          trace("agent", "dragon_front answered.");
          return msg.content || "(empty reply)";
        }
        var chain = Promise.resolve();
        calls.forEach(function (tc) {
          chain = chain.then(function () {
            var name = (tc.function.name || "").replace(/^website_/, "");
            var args = {};
            try { args = JSON.parse(tc.function.arguments || "{}"); } catch (e) { /* bad JSON */ }
            return dispatchAction(name, args).then(function (res) {
              messages.push({ role: "tool", tool_call_id: tc.id, content: JSON.stringify(res) });
            });
          });
        });
        return chain.then(loop);
      });
    }
    return loop();
  }

  // --- Peer network loading (spec §3.2): consent first ----------------------
  function loadPeerNetwork(url) {
    // url is a peer-network URL: site base + network name, e.g. "./dragon_news".
    var base = url.replace(/\/[^\/]*$/, "") || ".";
    var name = url.split("/").pop();
    trace("peer", "Peer contact requested: " + url + " — asking visitor first.");
    return askConsent("Another agent network wants to run in your browser: '" + name +
      "' from " + (global.location ? global.location.origin : "this site") +
      ". It will run locally on your key (if any) and never receives your key. Allow?")
      .then(function (ok) {
        if (!ok) { trace("peer", "Visitor declined peer contact with " + url + "."); return { declined: true }; }
        trace("peer", "Visitor approved peer contact with " + url + ".");
        return fetch(base + "/agent-manifest.json").then(function (r) {
          if (!r.ok) throw new Error("Peer manifest unavailable (HTTP " + r.status + ").");
          return r.json();
        }).then(function (peerManifest) {
          var entry = (peerManifest.networks || []).filter(function (n) { return n.name === name; })[0];
          if (!entry) throw new Error("Peer site has no network named '" + name + "' — refusing (exact match required).");
          return fetch(entry.hocon).then(function (r) {
            if (!r.ok) throw new Error("Peer network definition unavailable.");
            return r.json();
          }).then(function (def) {
            var info = validateNetwork(def);
            def._frontAgent = info.frontAgent;
            networks[name] = def;
            trace("peer", "Peer network '" + name + "' loaded and validated in this browser.");
            return { loaded: true, network: name };
          });
        });
      });
  }

  function askConsent(message) {
    return new Promise(function (resolve) {
      if (typeof document === "undefined") return resolve(false);
      var dlg = document.getElementById("consent-dialog");
      var msg = document.getElementById("consent-message");
      var yes = document.getElementById("consent-yes");
      var no = document.getElementById("consent-no");
      msg.textContent = message;
      dlg.classList.remove("hidden");
      function done(v) {
        dlg.classList.add("hidden");
        yes.removeEventListener("click", onYes);
        no.removeEventListener("click", onNo);
        resolve(v);
      }
      function onYes() { done(true); }
      function onNo() { done(false); }
      yes.addEventListener("click", onYes);
      no.addEventListener("click", onNo);
    });
  }

  // --- Public API ------------------------------------------------------------
  function ask(userText) {
    return loadNetwork("dragon_stock").then(function (def) {
      if (settings.mode === "llm") {
        trace("router", "LLM mode (BYOK): " + settings.model + " via " + settings.baseUrl);
        return runLLMMode(userText, def);
      }
      trace("router", "Demo mode: no key, rule-based agents on sample data.");
      return runDemoMode(userText);
    });
  }

  function askNews(ticker) {
    return loadPeerNetwork("./dragon_news").then(function (res) {
      if (res.declined) return "Peer network not loaded — you declined the connection.";
      if (settings.mode === "llm") {
        var def = networks["dragon_news"];
        var messages = [
          { role: "system", content: (def.tools[0].instructions || "") },
          { role: "user", content: "Summarise today's sample market headlines" + (ticker ? " for " + ticker : "") + "." }
        ];
        return callLLM(messages, def).then(function (msg) { return msg.content || "(empty reply)"; });
      }
      var r = global.DragonAgents.newsSummary(ticker);
      return r.ok ? r.text : r.reason;
    });
  }

  var api = {
    loadManifest: loadManifest, loadNetwork: loadNetwork, ask: ask, askNews: askNews,
    dispatchAction: dispatchAction, validateNetwork: validateNetwork,
    getSettings: function () { return settings; },
    setSettings: function (s) { settings = s; saveSettings(); },
    deleteSettings: deleteSettings,
    getManifest: function () { return manifest; },
    getTrace: function () { return traceLog; },
    trace: trace
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.DragonRuntime = api;
})(typeof window !== "undefined" ? window : globalThis);
