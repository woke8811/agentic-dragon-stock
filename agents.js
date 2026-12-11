// DragonAgent — deterministic agent logic (offline demo mode).
// Pure functions: no DOM, no network. Used by runtime.js in the browser
// and by tests/test.mjs under Node. The same logic is what the LLM-mode
// agents reproduce by calling the site actions; demo mode just runs the
// rule-based path so the site works with no key at all.
(function (global) {
  "use strict";

  var Data = global.DragonData || (typeof require !== "undefined" ? require("./data.js") : null);

  function fmtMoney(n) { return "$" + n.toFixed(2); }
  function fmtPct(n) { return (n >= 0 ? "+" : "") + n.toFixed(1) + "%"; }

  // --- Screener agent -------------------------------------------------------
  // criteria: { minChangePct?, maxPe?, sector?, minDivYield?, trend? }
  function screenStocks(criteria) {
    criteria = criteria || {};
    var out = Data.STOCKS.filter(function (s) {
      if (criteria.minChangePct != null && s.changePct < criteria.minChangePct) return false;
      if (criteria.maxChangePct != null && s.changePct > criteria.maxChangePct) return false;
      if (criteria.maxPe != null && s.pe > criteria.maxPe) return false;
      if (criteria.minDivYield != null && s.divYield < criteria.minDivYield) return false;
      if (criteria.sector && s.sector.toLowerCase().indexOf(String(criteria.sector).toLowerCase()) < 0) return false;
      if (criteria.trend && s.trend !== criteria.trend) return false;
      return true;
    });
    out.sort(function (a, b) { return b.changePct - a.changePct; });
    return out;
  }

  // --- Explainer agent ------------------------------------------------------
  // Explains a stock's recent move in plain language, grounded ONLY in the
  // sample dataset. Never invents a reason.
  function explainMove(symbol) {
    var s = Data.getStock(symbol);
    if (!s) return { ok: false, reason: "I don't have data for '" + symbol + "' in the sample dataset." };
    var direction = s.changePct > 0.5 ? "rose" : s.changePct < -0.5 ? "fell" : "was roughly flat";
    var related = Data.NEWS.filter(function (n) { return n.tickers.indexOf(s.symbol) >= 0; });
    var lines = [];
    lines.push(s.name + " (" + s.symbol + ") " + direction + " " + fmtPct(s.changePct) + " to " + fmtMoney(s.price) + " in the sample data.");
    lines.push("Why (from the sample data): " + s.catalyst);
    if (related.length) lines.push("Related headline: \"" + related[0].headline + "\" (" + related[0].sentiment + ").");
    lines.push("Context: P/E " + s.pe + ", RSI " + s.rsi + ", sector: " + s.sector + ", trend: " + s.trend + ".");
    lines.push("This is a demo explanation from generated sample data, not investment advice.");
    return { ok: true, symbol: s.symbol, text: lines.join("\n") };
  }

  // --- Watchlist agent ------------------------------------------------------
  // Pure helpers; persistence lives in the page (localStorage) via site actions.
  function watchlistSummary(watchlist) {
    var items = (watchlist || []).map(Data.getStock).filter(Boolean);
    if (!items.length) return { ok: true, text: "Your watchlist is empty. Add a stock, e.g. “add NVDA to my watchlist”.", movers: [] };
    var movers = items.filter(function (s) { return Math.abs(s.changePct) >= 2; });
    var lines = items.map(function (s) {
      return s.symbol + " " + fmtMoney(s.price) + " (" + fmtPct(s.changePct) + ")";
    });
    var text = "Watchlist (" + items.length + "): " + lines.join(", ") + ".";
    if (movers.length) {
      text += " Flagged movers (moved 2% or more): " + movers.map(function (s) { return s.symbol + " " + fmtPct(s.changePct); }).join(", ") + ".";
    } else {
      text += " No stock moved 2% or more in the sample data.";
    }
    return { ok: true, text: text, movers: movers.map(function (s) { return s.symbol; }) };
  }

  // --- Front-agent intent router (demo mode) --------------------------------
  // Returns { agent, args, reason } — which specialist should handle the request.
  function routeIntent(text) {
    var t = (text || "").toLowerCase();
    var symMatch = (text || "").toUpperCase().match(/\b[A-Z]{1,5}\b/g) || [];
    var symbol = null;
    if (symMatch) {
      for (var i = 0; i < symMatch.length; i++) {
        if (Data.getStock(symMatch[i])) { symbol = symMatch[i]; break; }
      }
    }
    if (/(watchlist|watch list|track|following)/.test(t)) return { agent: "watchlist_agent", args: { symbol: symbol, text: text }, reason: "watchlist keyword" };
    if (/(why|explain|what happened|moved|rose|fell|drop|jump)/.test(t) && symbol) return { agent: "explainer_agent", args: { symbol: symbol }, reason: "explain + symbol" };
    if (/(screen|find|show|list|top|gainer|loser|dividend|cheap|undervalued|rising|up today)/.test(t)) {
      var criteria = {};
      if (/dividend/.test(t)) criteria.minDivYield = 1.5;
      if (/gainer|rising|up today/.test(t)) criteria.minChangePct = 1;
      if (/loser|down/.test(t)) criteria.maxChangePct = -1;
      if (/cheap|low p\/e|undervalued/.test(t)) criteria.maxPe = 30;
      var m = t.match(/semiconductor|software|bank|energy|pharma|beverage|ev|electric/);
      if (m) criteria.sector = m[0] === "ev" || m[0] === "electric" ? "Electric Vehicles" : m[0];
      return { agent: "screener_agent", args: { criteria: criteria }, reason: "screening keyword" };
    }
    if (symbol) return { agent: "explainer_agent", args: { symbol: symbol }, reason: "symbol only" };
    return { agent: null, args: {}, reason: "no match" };
  }

  // --- News agent (peer network: dragon_news) -------------------------------
  function newsSummary(ticker) {
    var items = Data.NEWS.filter(function (n) {
      return !ticker || n.tickers.indexOf(ticker.toUpperCase()) >= 0;
    });
    if (!items.length) return { ok: false, reason: "No sample headlines for " + ticker + "." };
    var text = items.map(function (n) { return "• " + n.headline + " [" + n.tickers.join(", ") + ", " + n.sentiment + "]"; }).join("\n");
    return { ok: true, text: "Sample headlines (generated demo data):\n" + text };
  }

  var api = {
    screenStocks: screenStocks,
    explainMove: explainMove,
    watchlistSummary: watchlistSummary,
    routeIntent: routeIntent,
    newsSummary: newsSummary,
    fmtMoney: fmtMoney,
    fmtPct: fmtPct
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.DragonAgents = api;
})(typeof window !== "undefined" ? window : globalThis);
