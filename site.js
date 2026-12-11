// DragonAgent — page wiring. Boots the runtime, renders the sample market
// table and watchlist buttons, and connects the chat form, settings panel
// and peer-news button to the runtime. No secrets are ever written here.
(function () {
  "use strict";

  var $ = function (id) { return document.getElementById(id); };

  // --- Sample market table --------------------------------------------------
  function renderTable() {
    var tbody = document.querySelector("#stock-table tbody");
    tbody.innerHTML = "";
    DragonData.STOCKS.forEach(function (s) {
      var tr = document.createElement("tr");
      var cls = s.changePct >= 0 ? "up" : "down";
      tr.innerHTML =
        "<td><strong>" + s.symbol + "</strong></td><td>" + s.name + "</td><td>" + s.sector + "</td>" +
        "<td>$" + s.price.toFixed(2) + "</td>" +
        "<td class='" + cls + "'>" + DragonAgents.fmtPct(s.changePct) + "</td>" +
        "<td>" + s.pe + "</td><td>" + s.divYield.toFixed(2) + "%</td><td>" + s.rsi + "</td>";
      var td = document.createElement("td");
      var btn = document.createElement("button");
      btn.className = "secondary";
      btn.textContent = "Why moved?";
      btn.style.padding = "4px 8px";
      btn.addEventListener("click", function () { askUser("Why did " + s.symbol + " move?"); });
      td.appendChild(btn);
      tr.appendChild(td);
      tbody.appendChild(tr);
    });
  }

  // --- Chat -----------------------------------------------------------------
  function addMsg(who, text) {
    var log = $("chat-log");
    var div = document.createElement("div");
    if (who === "you") {
      div.className = "msg-user";
      div.textContent = "You: " + text;
    } else {
      div.className = "msg-agent";
      var whoEl = document.createElement("span");
      whoEl.className = "who";
      whoEl.textContent = who + ": ";
      div.appendChild(whoEl);
      div.appendChild(document.createTextNode(text));
    }
    log.appendChild(div);
    log.scrollTop = log.scrollHeight;
  }

  var busy = false;
  function askUser(text) {
    if (busy || !text) return;
    busy = true;
    addMsg("you", text);
    DragonRuntime.ask(text).then(function (answer) {
      addMsg("DragonAgent", answer);
    }).catch(function (err) {
      DragonRuntime.trace("error", String(err && err.message || err));
      addMsg("DragonAgent", "Something went wrong: " + (err && err.message || err) +
        "\n(The site still works in demo mode — check AI model settings.)");
    }).finally(function () { busy = false; });
  }

  // --- Settings -------------------------------------------------------------
  function refreshSettingsUI() {
    var s = DragonRuntime.getSettings();
    $("set-mode").value = s.mode;
    $("set-base").value = s.baseUrl;
    $("set-model").value = s.model;
    $("set-key").value = s.apiKey ? "••••••••" : "";
    var badge = $("mode-badge");
    if (s.mode === "llm" && s.apiKey) {
      badge.textContent = "LLM mode — " + s.model;
      badge.classList.add("llm");
    } else {
      badge.textContent = "Demo mode — no key needed";
      badge.classList.remove("llm");
    }
  }

  function init() {
    renderTable();
    refreshSettingsUI();

    DragonRuntime.loadManifest().catch(function (err) {
      DragonRuntime.trace("error", "Manifest failed to load: " + err.message);
      addMsg("DragonAgent", "Could not load agent-manifest.json — are you serving the site over HTTP? " +
        "Open it with: python3 -m http.server 8080 (file:// blocks fetch).");
    });

    $("chat-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var v = $("chat-input").value.trim();
      $("chat-input").value = "";
      askUser(v);
    });
    document.querySelectorAll(".samples button").forEach(function (b) {
      b.addEventListener("click", function () { askUser(b.getAttribute("data-q")); });
    });

    $("save-settings").addEventListener("click", function () {
      var key = $("set-key").value;
      var s = DragonRuntime.getSettings();
      var next = {
        mode: $("set-mode").value,
        baseUrl: $("set-base").value.trim() || "https://api.openai.com/v1",
        model: $("set-model").value.trim() || "gpt-4o-mini",
        // The placeholder dots are not a key: keep the saved one.
        apiKey: (key && key !== "••••••••") ? key : s.apiKey
      };
      if (next.mode === "llm" && !next.apiKey) {
        $("settings-status").textContent = "LLM mode needs an API key. Paste one, or stay in demo mode.";
        return;
      }
      DragonRuntime.setSettings(next);
      refreshSettingsUI();
      $("settings-status").textContent = next.mode === "llm"
        ? "Saved. LLM mode active — key stored only in this browser."
        : "Saved. Demo mode active — no key used.";
      DragonRuntime.trace("router", "Settings saved. Mode: " + next.mode + ", model: " + next.model);
    });
    $("delete-settings").addEventListener("click", function () {
      DragonRuntime.deleteSettings();
      refreshSettingsUI();
      $("settings-status").textContent = "Saved key deleted. Back to demo mode.";
    });

    $("ask-news").addEventListener("click", function () {
      if (busy) return;
      busy = true;
      addMsg("you", "What are today's market headlines? (peer network)");
      DragonRuntime.askNews().then(function (answer) {
        addMsg("Dragon News (peer)", answer);
      }).catch(function (err) {
        addMsg("Dragon News (peer)", "Peer call failed: " + (err && err.message || err));
      }).finally(function () { busy = false; });
    });

    addMsg("DragonAgent", "Hi — I'm DragonAgent. Ask me to screen stocks, explain a move, or check your watchlist. " +
      "I'm running in demo mode on sample data, so everything works with no key.");
  }

  document.addEventListener("DOMContentLoaded", init);
})();
