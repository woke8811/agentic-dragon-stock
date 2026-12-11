# DragonAgent — submission checklist

Hackathon: **Open Agentic Web Challenge** — https://cognizant-agenticweb.devpost.com/
Deadline: **Monday, January 11, 2027, 8:00 AM PT** (= January 12, 2027, 00:00 CST).
Judging: Jan 11–18, 2027. **The site must stay live and free until judging ends (Jan 18, 5:00 PM PT).**
Prizes: 1st $5,000 / 2nd $3,000 / 3rd $2,000 (+ Otari credits, swag).

## Already done (by the agent)

- [x] Site built and tested locally (72 automated checks pass; all 13 files serve HTTP 200; demo-mode agent flow exercised end to end).
- [x] Public GitHub repo: https://github.com/woke8811/agentic-dragon-stock
- [x] README with spec compliance, how to run, and how demo mode works.
- [x] Demo video script + shot list: `DEMO_SCRIPT.md` (under 2 minutes, your own voice).

## Must be done by the user (the agent cannot do these)

### 1. Host the site at a public URL (do this first)
- [ ] Deploy the repo to a free static host (GitHub Pages is simplest:
      repo Settings → Pages → deploy from `main` branch, root folder).
      The public URL will be `https://woke8811.github.io/agentic-dragon-stock/`.
- [ ] Open the public URL in a browser and check: market table renders,
      "Top gainers" answers, trace panel updates, no console errors.
- [ ] Keep the site live until **Jan 18, 2027, 5:00 PM PT** (rules requirement).

### 2. Register + record the video
- [ ] Register for the hackathon on Devpost (free Devpost account, "Join Hackathon").
- [ ] Record the demo video following `DEMO_SCRIPT.md` — **your own voice,
      no AI narration**, under 2 minutes, showing the site in the browser.
- [ ] Upload it to YouTube as **public** and copy the link.

### 3. Take screenshots
- [ ] Take 1–3 screenshots of the site (chat answer + trace panel is the best one).

### 4. Submit on Devpost (before Jan 11, 2027 8:00 AM PT)
- [ ] Devpost → "Enter a Submission": project URL = the public site URL.
- [ ] Text description — suggested draft (adapt freely):
      > DragonAgent is an open agentic stock research website. A network of
      > agents (screener, explainer, watchlist) runs entirely in the browser
      > under the Open Agentic Web MVP spec: it publishes agent-manifest.json,
      > a resolved network definition, a browser runtime, and a peer news
      > network loaded only after user consent. It works with no key at all
      > (offline demo mode on sample data) or with the visitor's own
      > OpenAI-compatible key (BYOK). All data is generated sample data, not
      > investment advice. Code: https://github.com/woke8811/agentic-dragon-stock
- [ ] Video link = the public YouTube URL.
- [ ] Screenshots uploaded.
- [ ] Submit. You can edit the draft any time before the deadline.

## Rules notes (verified from the official rules page, Dec 11, 2026)

- **Eligibility:** the excluded list is Brazil, Quebec, Russia, Crimea, Cuba,
  Iran, North Korea and OFAC-sanctioned countries. **Mainland China is NOT
  listed** — no blocker found. (If your residence changes, re-check the rules.)
- **New & Existing:** projects must be newly created OR significantly updated
  after the submission period started (Nov 11, 2026). This project was newly
  created in Dec 2026 — compliant.
- **Video:** under 2 minutes; entrant explains the project (not AI-generated);
  public on YouTube; no third-party trademarks or copyrighted music.
- **Language:** all submission materials in English (or with an English
  translation). The site, script and README are already in English.
- **Otari (optional):** the project does not use Mozilla Otari, so no Otari
  email or feedback sentence is needed.
- **No blockers found.** Nothing in the rules requires a server, a paid
  service, or a key — the offline demo mode is the point.
