# TargetGlance — demo video script (≤3 min)
Prepared 2026-11-29 ~08:15 IST, filing day. Deadline: Nov 30, 01:29 IST.
Storyboard source: `DORAHACKS_SUBMISSION.md` (9 shots). Numbers below were
re-verified live this morning — do not swap in older figures.

## Verified this morning (2026-11-29 02:44–02:45 UTC)
- Tests: **167 passed** with the dev server up (`npm test`); 166 + 1 skipped without it
  (the skipped one is the live mock-run, which needs the server).
- Proof Lab, verified live 2026-11-29 ~14:50 IST: Monte Carlo on NVDA's story
  zones (1,000 synthetic months, seeded): **plan beat holding in 86.6%**,
  median plan 0%, worst −1.66%, median hold −32.7%, plan traded in 29.7% of
  months. Optimizer on NVDA: width ×0.5 won the sweep, fitted half 0% vs hold
  −22.8%, unseen half −0.38% vs hold −9.45%.
- Live backtest, NVDA, zones buy 155–162 / sell 164–168 / stop 140, via
  `GET /api/backtest?symbol=NVDA` on the local server (source: Yahoo, mock: false,
  22 daily closes): **2 buys, 1 stop-out, plan −1.06% vs hold −30.13%**,
  final equity $9,893.50. Trades: BUY 3 @ 156.14 (Nov 16) → STOP SELL 3 @ 125.53
  (Nov 20) → BUY 3 @ 155.38 (Nov 24), still open.
- Live NVDA quote at check time: **$150.49** (Yahoo, session CLOSED — Sunday,
  market shut; the glasses will show the CLOSED chip in the shoot, which is honest).

## Shoot notes
- Voice: Kokoro `af_heart` by default (local, already set up). User voice is the
  alternative — ask once at the shoot, don't re-litigate.
- Shoot the glasses shots from the running app (vite dev + proxy server on the
  shoot machine). The G2 mirror is the watchlist; the companion is
  `companion.html` with Judge Mode for the simulated dip/spike.
- Shot 8 (BTC draft + A/B): tap Draft my plan, then A/B — read the actual
  lines on screen, whatever they say. Walk-forward numbers verified live
  2026-11-29 ~14:25 IST: NVDA draft (anchor 166.19, σ 3.67%/day) graded
  −0.45% vs hold −9.45% on the unseen half, A/B draft won by 0.61 pts;
  BTC draft (anchor 61,913, σ 2.28%) 1 buy, −0.01% vs hold −5.16%.
- End card URLs: repo `github.com/Eren-dotcom/TargetGlance-` (public, round 8
  until the round-9 push lands). Hosted demo URL goes on the card only if the
  Vercel import clears; otherwise the card says "runs locally + packaged
  .ehpk" and the filing attaches `targetglance.ehpk` (92,455 B) and
  `artifacts/targetglance.zip` (rounds 9+10, rebuilt from local commit 2643296).

## Script (narration in quotes, ~2:55 total)

### 1. Watchlist (0:00–0:20)
Visual: G2 mirror — NVDA / SOL / BTC, range bars, session chips, LIVE badges.
"TargetGlance runs on Even G2 glasses. You set your buy and sell zones in
advance. The glasses show one line per asset — price, range bar, and whether
the data is live. Nothing else."

### 2. Speak a plan (0:20–0:40)
Visual: companion, tap Speak, say the phrase, transcript fills the box,
targets land on the glasses.
"Set a plan by speaking. NVDA, buy 155 to 162, sell 164 to 168, stop 140.
The words become zones on the glasses. No typing, no menus."

### 3. Plan Proof (0:40–1:05)
Visual: companion Plan Proof card, then the same proof line on the glasses
detail screen.
"Before this plan can alert you, TargetGlance replays it over the last
month of real prices — the same engine that runs live. Two buys, one stop.
Plan minus 1.1 percent. Just holding: minus 30.1. The stop did its job in a
crash month. And one month is one path — so Monte Carlo shuffles those same
real returns into a thousand synthetic months. This plan beat holding in
eighty-seven percent of them. Proof doesn't promise profit. It shows the
damage first."

### 4. The alert (1:05–1:30)
Visual: Judge Mode simulates a dip into the buy zone → glasses flash
BUY ZONE HIT → one tap → paper buy → undo toast.
"When the price crosses into your zone, the glasses flash once. One tap
buys — on paper only. Changed your mind? Undo, five seconds."

### 5. Sell ladder + grade (1:30–1:50)
Visual: simulate a spike → sell-rung flash → tap → realised gain in
Portfolio, DISCIPLINE line under it.
"The sell side pays out in three rungs, not all at once. Then the journal
grades the session: how many trades came from your own alerts, and how many
were impulse taps."

### 6. Detail + chart (1:50–2:10)
Visual: long-press → candle chart with zones drawn on it, swipe 1D / 5D / 1M.
"Long-press any asset for the chart, with your zones drawn on it. Swipe
for the day, the week, the month."

### 7. Honest data (2:10–2:25)
Visual: force mock → badges flip to MOCK with the reason; probe shows
Binance 451, chain live.
"If a source dies, the badge says so. Binance is blocked from some regions,
so the app walks a chain — Coinbase, OKX, Kraken — and names the source on
every row. Mock data is labelled mock, never dressed up as live."

### 8. The machine drafts, the engine referees (2:25–2:45)
Visual: companion on BTC — tap ✨ Draft my plan: zones appear (walk-forward
note on screen: drafted from the first half, graded on the half it never
saw). Then tap A/B: two proof lines and the verdict.
"Don't trust your own numbers? The app drafts its own — zones sized by how
the asset actually moves, built from the first half of the month and graded
on the half it never saw. Then it referees: my zones against the machine's,
same days, same engine. Read the verdict on screen."

### 9. End card (2:45–2:55)
Visual: repo URL + hosted demo URL (or "runs locally + .ehpk"), "Paper only.
No real orders."
"TargetGlance. Set your zones, prove them on history, get alerted only on
crossings, get graded on whether you followed your own plan. Paper only.
No real orders."

## Filing checklist (unchanged from DORAHACKS_SUBMISSION.md)
- [x] Public repo (round 8; round 9 = 11 modified + 3 new files, unpushed)
- [x] Packaged build: targetglance.ehpk + artifacts/targetglance.zip (round 9)
- [ ] Demo video link (YouTube, ≤3 min) — script above is ready to shoot
- [ ] Submit before Nov 30, 01:29 IST, verify confirmation / BUIDL URL
