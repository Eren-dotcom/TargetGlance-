# TargetGlance — DoraHacks submission copy
Hackathon: Heads Up: Even Realities Hackathon by TVM Ventures & Daos Hub
Deadline: Nov 29, 2026, 23:59 Dubai time (Nov 30, 01:29 IST)
Repo: https://github.com/Eren-dotcom/TargetGlance-
Hosted demo: _Vercel URL lands here when the import finishes — judges can click and run the companion + Judge Mode without installing anything._
Track: 03 · Exchanges & Stocks (main track)

## Name
TargetGlance

## Tagline (one line)
The plan-first trading app for Even G2: set your zones, prove them on last month's prices, get alerted only on crossings, and get graded on whether you followed your own plan. Paper only.

## Description

**The problem.** Price alerts on a phone are either too late or too loud. A trader who
already decided "I buy NVDA between 118 and 122, I sell between 148 and 152" does not
need another chart — they need the moment a price enters a zone, in half a second,
without picking up a phone.

**Who it is for.** Retail stock and crypto holders who trade in sessions and want
discipline at a glance: zones they set in advance, one tap to act, nothing automatic.

**What makes it different.** Every other glance app shows you a price. TargetGlance runs a
four-step loop no ticker has: **Plan → Proof → Alert → Grade.** You set buy/sell zones in
advance (the plan). Before that plan may alert you, the app replays the *same* crossing
engine that runs live — not a second, friendlier simulator — over the last month of real
daily closes, with the same ladder and the same stop, and shows the proof on the glasses'
detail screen: `PROOF · 2 BUYS · PLAN -1.1% VS HOLD -30.1% · 1 STOP`. In the month NVDA
fell 30%, a proved plan lost 1% — because its stop fired. Proof does not promise profit;
it shows you the damage your plan would have taken before real money does. After the
session, the journal grades you: **Discipline** — the share of your trades that came
from your own alerts versus manual impulse taps, stops honored counted. And if you do
not trust your own numbers, the machine drafts its own: **Auto-Plan** measures the
asset's daily volatility from the first half of the month and drafts zones in σ steps
around the split price, then the proof grades that draft on the second half — days the
draft never saw. On NVDA's crash month the draft (σ 3.7%/day, anchored at 166.19) took
2 buys and its stop and lost 0.45% while holding lost 9.45% over the same days.
**A/B Proof** referees your zones against the draft on the same graded days — on NVDA
the draft won by 0.61 pts. And the **Proof Lab** goes past a single history:
**Monte Carlo** bootstraps the asset's real daily returns into 1,000 synthetic months
and grades the plan on all of them — NVDA's zones beat holding in 86.6% of those
months (worst case −1.7% vs a median hold of −32.7%) — while the **Optimizer** fits
the draft's width on one half of the month and is graded on the half it never saw.
The app's job is not more alerts. It is fewer, planned ones.

**How it works.** TargetGlance runs on Even Realities G2 (576×288). The watchlist shows
each asset with a range bar between its buy and sell zones, a session chip
(LIVE / PRE / AH / CLOSED / 24-7) and a data-quality badge (LIVE / STALE / MOCK — with
the reason when a row is not live). When a price crosses into a buy zone while you are
flat, the glasses flash one line — zone, price, paper order size — and one tap executes
a paper buy. Holding turns the sell side into a three-rung take-profit ladder; a stop
breach exits the lot. Every alert is crossing-only with hysteresis and a 60-second
cooldown, so sitting in a zone never re-alerts. A long-press opens a detail screen with
a real 288×144 candle chart (zones drawn on it) and a target editor. The phone companion
(Judge Mode) sets targets by typing — or speaking — a phrase like "SOL buy 140 sell 180"
(the Speak button uses the browser's built-in speech recognition; the same regex parser
runs, no audio leaves the browser), simulates dips and spikes, and exports the trade
journal.

**Live data, no keys.** Crypto quotes walk a keyless chain — Binance → Coinbase → OKX →
Kraken — because Binance answers HTTP 451 from restricted regions (verified live during
the build: Binance blocked, Coinbase served BTC live). Stocks come from Yahoo's public
chart endpoint, candles from Binance klines with a Coinbase fallback. Optional server-side
keys (Finnhub / Twelve Data / Polygon) add a documented rate limit; the app runs fully
without them. All state lives on the app's own server, so the phone and the glasses —
different storage origins on real hardware — stay in sync.

**Safety.** Paper trading only. No real orders, no exchange or broker keys, no custody,
no financial advice. Cash can never go negative, fills use the live price at tap time,
and every trade can be undone within 5 seconds.

**Tech.** TypeScript, Vite, Even Hub SDK 0.0.16, one text container on the glasses
(every line measured with pretext so it can never wrap), a framework-free Node quote
service, 167 automated tests including the full 90-second demo played end to end over
real HTTP against live data.

## Demo video script (≤3 min, storyboard for the build)
1. (0:00) Watchlist on the G2 mirror: NVDA / SOL / BTC, range bars, session chips, LIVE badges.
2. (0:20) Companion: tap Speak, say "NVDA buy 155-162 sell 164-168 stop 140" — transcript fills the box, targets land on the glasses.
3. (0:40) **Plan Proof**: Run proof → the live engine replays those zones over last month's real closes: "PLAN −1.1% VS HOLD −30.1% · 1 STOP" — the stop saved the plan in a crash month. Then Monte Carlo: 1,000 synthetic months from the same real returns — the plan beat holding in 86.6% of them. Glasses detail screen shows the same proof line under the zones.
4. (1:05) Companion: simulate dip into the zone → glasses flash BUY ZONE HIT → tap → paper buy, undo toast.
5. (1:30) Simulate spike → sell-rung flash → tap → realised gain in Portfolio — with the DISCIPLINE line grading the session's trades on-plan vs manual.
6. (1:50) Long-press: candle chart detail with zones; swipe cycles 1D / 5D / 1M.
7. (2:10) Force mock → badges flip to MOCK with the reason; probe shows Binance 451, chain live.
8. (2:25) The machine drafts, the engine referees: on BTC, tap Draft my plan — zones appear from volatility alone (walk-forward: drafted from the first half, graded on the half it never saw) — then A/B: mine vs draft declares a winner on screen.
9. (2:45) Reset → clean slate. End card: repo URL + hosted demo URL + "Paper only. No real orders."

## Optional: API feature requests (up to 5)
1. A documented background/alert delivery path for G2 apps, or a clear statement that none exists — apps currently cannot alert when closed.
2. A monospace or fixed-advance font option for tabular data on the 576×288 display.
3. Speech-to-text access for the G2 microphone, or a documented partner endpoint — the SDK gives raw PCM only.
4. Simulator parity notes: which glyphs and brightness steps the firmware really supports, published as a machine-readable table.
5. A hosted dev tunnel option so a packaged .ehpk can reach a local quote service without manual whitelist edits.

## How did you hear about this hackathon?
(Leave for the user to confirm at filing — DoraHacks account tofikhashmi2222@gmail.com.)

## Filing checklist
- [x] Public repo with README + setup: https://github.com/Eren-dotcom/TargetGlance-
- [x] Packaged build: targetglance.ehpk (local, attach if the form accepts it)
- [ ] Demo video link (YouTube, ≤3 min) — pending build + upload
- [ ] Submit before Nov 29, 23:59 Dubai time and verify the confirmation / BUIDL URL
