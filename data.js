// DragonAgent — sample stock dataset.
// GENERATED SAMPLE DATA for demo purposes only. Prices, changes and news
// headlines are synthetic and DO NOT reflect real market data.
// Nothing here is investment advice.
(function (global) {
  "use strict";

  var STOCKS = [
    { symbol: "NVDA", name: "NVIDIA Corp", sector: "Semiconductors", price: 182.45, changePct: 3.2,  volumeM: 214, pe: 52.1, divYield: 0.03, marketCapB: 4470, rsi: 68, trend: "up",   catalyst: "Data-center GPU demand beat expectations; new AI chip orders reported." },
    { symbol: "AAPL", name: "Apple Inc", sector: "Consumer Electronics", price: 268.30, changePct: 0.8,  volumeM: 48,  pe: 36.4, divYield: 0.42, marketCapB: 4010, rsi: 55, trend: "flat", catalyst: "Services revenue grew; iPhone demand steady ahead of the holiday quarter." },
    { symbol: "MSFT", name: "Microsoft Corp", sector: "Software", price: 512.10, changePct: 1.4,  volumeM: 19,  pe: 38.2, divYield: 0.68, marketCapB: 3805, rsi: 58, trend: "up",   catalyst: "Cloud growth re-accelerated; AI copilot subscriptions expanding." },
    { symbol: "TSLA", name: "Tesla Inc", sector: "Electric Vehicles", price: 348.75, changePct: -2.6, volumeM: 96,  pe: 178.0, divYield: 0.0, marketCapB: 1120, rsi: 41, trend: "down", catalyst: "Deliveries missed analyst estimates; price cuts weighed on margins." },
    { symbol: "AMD", name: "Advanced Micro Devices", sector: "Semiconductors", price: 164.20, changePct: 4.1,  volumeM: 88,  pe: 96.5, divYield: 0.0, marketCapB: 266, rsi: 71, trend: "up",   catalyst: "AI accelerator orders surged; data-center segment guidance raised." },
    { symbol: "JPM", name: "JPMorgan Chase", sector: "Banks", price: 312.55, changePct: 0.5,  volumeM: 11,  pe: 15.8, divYield: 1.92, marketCapB: 872, rsi: 52, trend: "flat", catalyst: "Trading revenue solid; net interest income in line with guidance." },
    { symbol: "XOM", name: "Exxon Mobil", sector: "Energy", price: 118.90, changePct: -1.1, volumeM: 22,  pe: 13.9, divYield: 3.35, marketCapB: 518, rsi: 47, trend: "down", catalyst: "Oil prices slipped on inventory build; refining margins narrowed." },
    { symbol: "AMZN", name: "Amazon.com Inc", sector: "E-commerce / Cloud", price: 231.40, changePct: 1.9,  volumeM: 41,  pe: 42.7, divYield: 0.0, marketCapB: 2460, rsi: 61, trend: "up",   catalyst: "AWS growth beat estimates; advertising revenue hit a new high." },
    { symbol: "META", name: "Meta Platforms", sector: "Social / Advertising", price: 612.80, changePct: -0.9, volumeM: 14,  pe: 27.3, divYield: 0.35, marketCapB: 1550, rsi: 49, trend: "flat", catalyst: "Ad pricing softened; Reality Labs losses continued to weigh." },
    { symbol: "LLY", name: "Eli Lilly", sector: "Pharma", price: 948.20, changePct: 2.4,  volumeM: 6,   pe: 58.9, divYield: 0.62, marketCapB: 900, rsi: 64, trend: "up",   catalyst: "Weight-loss drug sales beat forecasts; new trial data was positive." },
    { symbol: "KO", name: "Coca-Cola Co", sector: "Beverages", price: 71.35, changePct: 0.3,  volumeM: 13,  pe: 26.1, divYield: 2.95, marketCapB: 308, rsi: 54, trend: "flat", catalyst: "Pricing power held; volumes steady in North America." },
    { symbol: "PLTR", name: "Palantir Technologies", sector: "Software", price: 178.60, changePct: 5.8,  volumeM: 74,  pe: 245.0, divYield: 0.0, marketCapB: 425, rsi: 76, trend: "up",   catalyst: "Government contracts expanded; commercial revenue grew sharply." }
  ];

  var NEWS = [
    { id: "n1", headline: "Chipmakers rally as AI infrastructure spending tops forecasts", tickers: ["NVDA", "AMD"], sentiment: "positive" },
    { id: "n2", headline: "EV deliveries miss estimates; analysts trim price targets", tickers: ["TSLA"], sentiment: "negative" },
    { id: "n3", headline: "Cloud giants report accelerating AI workloads", tickers: ["MSFT", "AMZN"], sentiment: "positive" },
    { id: "n4", headline: "Oil slips on inventory build; energy shares drift lower", tickers: ["XOM"], sentiment: "negative" },
    { id: "n5", headline: "Weight-loss drug demand keeps pharma in focus", tickers: ["LLY"], sentiment: "positive" },
    { id: "n6", headline: "Banks steady as trading desks beat a quiet quarter", tickers: ["JPM"], sentiment: "neutral" }
  ];

  function getStock(symbol) {
    if (!symbol) return null;
    var s = String(symbol).toUpperCase().trim();
    for (var i = 0; i < STOCKS.length; i++) {
      if (STOCKS[i].symbol === s) return STOCKS[i];
    }
    return null;
  }

  var api = { STOCKS: STOCKS, NEWS: NEWS, getStock: getStock };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.DragonData = api;
})(typeof window !== "undefined" ? window : globalThis);
