# DragonAgent demo video — script + shot list

**Rules (from Devpost):** under 2 minutes (judges are not required to watch
beyond 2:00). Must show the project running in a web browser. Must include
the entrant explaining the project **in their own voice — no AI narration**.
Upload to YouTube (public) and paste the link in the Devpost submission.
No third-party trademarks, copyrighted music or material.

**Target length:** ~1:45. Record in your own voice, in English (submission
materials must be in English). Screen-record the browser at 1080p; keep the
mouse movements slow and deliberate.

## Script (approx. 105 seconds of talking)

| Time | Say (your own words — adapt freely) | Show |
|---|---|---|
| 0:00–0:12 | "Hi, I'm [name]. This is DragonAgent — an agentic stock research website I built for the Open Agentic Web Challenge. The whole agent network runs right here in the browser." | Full site in the browser. Scroll slowly over the market table, then the chat panel. |
| 0:12–0:30 | "There are three agents behind it. A screener finds stocks, an explainer tells you why a stock moved, and a watchlist agent tracks what you follow. They only answer from the site's own data — they never make up numbers." | Click **Top gainers**. Wait for the answer. Point at the agent trace panel as the hops appear. |
| 0:30–0:48 | "Here's the explainer. Why did Tesla fall?" | Type or click **Why did TSLA fall?** Show the plain-language answer with the recorded reason. |
| 0:48–1:05 | "The watchlist agent flags anything that moved two percent or more — and if I ask it to add a stock, the browser asks me first. Writes are confirmed by the user, never by the model." | Click **My watchlist**, then **Add AMD**. Show the confirmation dialog, click **Yes, do it**. |
| 1:05–1:22 | "It works with no key at all — that's demo mode, running on sample data. But if I have my own key, I can plug in any OpenAI-compatible model, and the key never leaves my browser." | Open **⚙ AI model settings**. Show the mode selector and the note about the key staying local. Do NOT type a real key on camera. |
| 1:22–1:40 | "And it's a real agentic website: it publishes an agent manifest and a network definition, and it can load a peer network — Dragon News — after I consent. That's the open agentic web: sites calling each other's agents." | Click **Ask Dragon News (peer network)**. Show the consent card, click **Allow**, show the headlines. |
| 1:40–1:50 | "Everything is open source and static — no server, no account. Thanks for watching." | Show the spec section at the bottom of the page / the GitHub repo page. End. |

## Shot list (recording checklist)

1. Browser open on the hosted site URL (not `localhost` if possible — the
   public URL is what judges will open; if the host isn't live yet, use the
   local server and say so in the submission text).
2. Sample question buttons visible; chat answers appear with the trace
   updating underneath.
3. Confirmation dialog for the watchlist add — must be visible on screen.
4. Settings panel open — show the "key stays in this browser" text.
5. Peer consent card — show it before clicking Allow.
6. End card: repo URL on screen for 3 seconds.

## Before recording

- [ ] Site is hosted at its public URL and loads with no errors.
- [ ] Clear the watchlist first (fresh browser profile) so the demo is clean.
- [ ] Close other tabs/notifications; mute chat apps.
- [ ] Do a dry run once, timed — cut any shot that pushes past 1:55.
- [ ] Do NOT show any real API key on screen. Use demo mode for the whole video.
