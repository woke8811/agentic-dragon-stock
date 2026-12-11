// DragonAgent — registered site actions (spec §3.1).
// Each action declares name, purpose, JSON Schema input, effect class and a
// handler. The runtime validates arguments against the schema, shows the
// user a confirmation dialog before any WRITE action, and reports outcomes
// (succeeded / cancelled / unknown) back to the agent — it never retries a
// write whose outcome is unknown.
(function (global) {
  "use strict";

  var WATCH_KEY = "dragonagent.watchlist.v1";
  var DEFAULT_WATCH = ["NVDA", "AAPL"];

  function loadWatchlist() {
    try {
      var raw = global.localStorage && global.localStorage.getItem(WATCH_KEY);
      if (raw) {
        var list = JSON.parse(raw);
        if (Array.isArray(list)) return list.filter(function (s) { return typeof s === "string"; });
      }
    } catch (e) { /* storage unavailable: fall through to default */ }
    return DEFAULT_WATCH.slice();
  }
  function saveWatchlist(list) {
    try { global.localStorage && global.localStorage.setItem(WATCH_KEY, JSON.stringify(list)); } catch (e) { /* ignore */ }
  }

  var ACTIONS = [
    {
      name: "get_stock_quote",
      purpose: "Read the sample quote (price, change, P/E, dividend, RSI, sector) for one stock symbol.",
      effect: "read",
      inputSchema: {
        type: "object",
        properties: { symbol: { type: "string", description: "Stock ticker, e.g. NVDA" } },
        required: ["symbol"]
      },
      handler: function (args) {
        var s = global.DragonData.getStock(args.symbol);
        if (!s) return { ok: false, reason: "Unknown symbol '" + args.symbol + "' in the sample dataset." };
        return { ok: true, stock: s };
      }
    },
    {
      name: "screen_stocks",
      purpose: "Find sample stocks matching screening criteria (change, P/E, dividend yield, sector, trend).",
      effect: "read",
      inputSchema: {
        type: "object",
        properties: {
          minChangePct: { type: "number" }, maxChangePct: { type: "number" },
          maxPe: { type: "number" }, minDivYield: { type: "number" },
          sector: { type: "string" }, trend: { type: "string", enum: ["up", "down", "flat"] }
        }
      },
      handler: function (args) {
        var results = global.DragonAgents.screenStocks(args || {});
        return { ok: true, count: results.length, results: results };
      }
    },
    {
      name: "explain_move",
      purpose: "Explain in plain language why a stock moved, grounded only in the sample dataset.",
      effect: "read",
      inputSchema: {
        type: "object",
        properties: { symbol: { type: "string" } },
        required: ["symbol"]
      },
      handler: function (args) {
        return global.DragonAgents.explainMove(args.symbol);
      }
    },
    {
      name: "get_watchlist",
      purpose: "Read the user's watchlist and flag stocks that moved 2% or more.",
      effect: "read",
      inputSchema: { type: "object", properties: {} },
      handler: function () {
        return global.DragonAgents.watchlistSummary(loadWatchlist());
      }
    },
    {
      name: "add_to_watchlist",
      purpose: "Add a stock symbol to the user's watchlist. Requires user confirmation.",
      effect: "write",
      inputSchema: {
        type: "object",
        properties: { symbol: { type: "string" } },
        required: ["symbol"]
      },
      handler: function (args) {
        var s = global.DragonData.getStock(args.symbol);
        if (!s) return { ok: false, reason: "Unknown symbol '" + args.symbol + "'." };
        var list = loadWatchlist();
        if (list.indexOf(s.symbol) >= 0) return { ok: true, already: true, symbol: s.symbol, watchlist: list };
        list.push(s.symbol);
        saveWatchlist(list);
        return { ok: true, symbol: s.symbol, watchlist: list };
      }
    },
    {
      name: "remove_from_watchlist",
      purpose: "Remove a stock symbol from the user's watchlist. Requires user confirmation.",
      effect: "write",
      inputSchema: {
        type: "object",
        properties: { symbol: { type: "string" } },
        required: ["symbol"]
      },
      handler: function (args) {
        var list = loadWatchlist();
        var idx = list.indexOf(String(args.symbol).toUpperCase());
        if (idx < 0) return { ok: false, reason: "'" + args.symbol + "' is not on the watchlist." };
        list.splice(idx, 1);
        saveWatchlist(list);
        return { ok: true, symbol: String(args.symbol).toUpperCase(), watchlist: list };
      }
    },
    {
      name: "get_market_snapshot",
      purpose: "Read a summary of the whole sample market: gainers, losers, average move.",
      effect: "read",
      inputSchema: { type: "object", properties: {} },
      handler: function () {
        var stocks = global.DragonData.STOCKS;
        var gainers = stocks.filter(function (s) { return s.changePct > 0; }).length;
        var avg = stocks.reduce(function (a, s) { return a + s.changePct; }, 0) / stocks.length;
        var top = stocks.slice().sort(function (a, b) { return b.changePct - a.changePct; })[0];
        var bottom = stocks.slice().sort(function (a, b) { return a.changePct - b.changePct; })[0];
        return { ok: true, total: stocks.length, gainers: gainers, losers: stocks.length - gainers,
                 avgChangePct: +avg.toFixed(2), topGainer: top.symbol, topLoser: bottom.symbol };
      }
    }
  ];

  function findAction(name) {
    for (var i = 0; i < ACTIONS.length; i++) if (ACTIONS[i].name === name) return ACTIONS[i];
    return null;
  }

  // Minimal JSON Schema validation for the shapes we declare (required +
  // types + enum). The runtime rejects invalid arguments before dispatch.
  function validateArgs(action, args) {
    args = args || {};
    var schema = action.inputSchema || {};
    var req = schema.required || [];
    for (var i = 0; i < req.length; i++) {
      if (args[req[i]] === undefined || args[req[i]] === null || args[req[i]] === "") {
        return "missing required argument: " + req[i];
      }
    }
    var props = schema.properties || {};
    for (var key in props) {
      if (args[key] === undefined) continue;
      var expected = props[key].type;
      var actual = typeof args[key];
      if (expected === "number" && actual !== "number") return "argument '" + key + "' must be a number";
      if (expected === "string" && actual !== "string") return "argument '" + key + "' must be a string";
      if (props[key].enum && props[key].enum.indexOf(args[key]) < 0) {
        return "argument '" + key + "' must be one of: " + props[key].enum.join(", ");
      }
    }
    return null;
  }

  var api = { ACTIONS: ACTIONS, findAction: findAction, validateArgs: validateArgs,
              loadWatchlist: loadWatchlist, saveWatchlist: saveWatchlist };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.DragonActions = api;
})(typeof window !== "undefined" ? window : globalThis);
