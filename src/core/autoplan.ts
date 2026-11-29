import { backtest, type BacktestResult } from './backtest.ts';
import type { Candle } from './candles.ts';
import { roundMoney, validateTargets, type Targets } from './targets.ts';

/**
 * Draft a plan from how the asset actually moves, then let the proof judge it.
 * Volatility is the standard deviation of daily close-to-close returns over the
 * window — the same candles the backtest replays, so the draft and its grade
 * always describe the same month.
 */
export function dailySigma(candles: Candle[]): number | null {
  const closes = candles.map((c) => c.c).filter((c) => c > 0);
  if (closes.length < 6) return null;
  const rets: number[] = [];
  for (let i = 1; i < closes.length; i++) rets.push(closes[i]! / closes[i - 1]! - 1);
  const mean = rets.reduce((a, r) => a + r, 0) / rets.length;
  return Math.sqrt(rets.reduce((a, r) => a + (r - mean) ** 2, 0) / rets.length);
}

/**
 * Zones at round multiples of one daily σ from the current price: buy one-to-two σ
 * under, sell two-to-three σ over, stop three σ under, all scaled by `width`. σ is
 * clamped to 1–8% a day — below that the zones would hug the price, above it they
 * would sit so far away the plan could never fire. A draft that fails the app's own
 * validation is no draft.
 */
function draftAt(candles: Candle[], price: number, width: number): { targets: Targets; sigmaPct: number } | null {
  const sigma = dailySigma(candles);
  if (sigma === null || !(price > 0)) return null;
  const s = Math.min(0.08, Math.max(0.01, sigma)) * width;
  const at = (k: number) => roundMoney(price * (1 + k * s));
  const targets: Targets = {
    buy: { low: at(-2), high: at(-1) },
    sell: { low: at(2), high: at(3) },
    stop: at(-3),
  };
  if (validateTargets(targets, price).length) return null;
  return { targets, sigmaPct: Math.round(sigma * 10_000) / 100 };
}

export function draftPlan(candles: Candle[], price: number): { targets: Targets; sigmaPct: number } | null {
  return draftAt(candles, price, 1);
}

/** The widths the optimizer sweeps, as multiples of the standard σ draft. */
export const OPTIMIZE_WIDTHS = [0.5, 0.75, 1, 1.25, 1.5, 2] as const;

export interface OptimizedPlan {
  targets: Targets;
  sigmaPct: number;
  width: number;
  /** The winner's grade on the very candles it was fitted on — in-sample, labelled as such. */
  train: BacktestResult;
}

/**
 * Fit the draft width on the training candles: draft at every width, replay each on
 * the same training window, keep the best plan return. Width 1 (the standard draft)
 * is always a candidate, so the winner can never be worse than the standard draft
 * in-sample. Whether the fit generalizes is a separate question — the caller grades
 * the winner on unseen candles and shows both numbers.
 */
export function optimizePlan(symbol: string, train: Candle[]): OptimizedPlan | null {
  const anchor = train.at(-1)?.c ?? 0;
  let best: OptimizedPlan | null = null;
  for (const width of OPTIMIZE_WIDTHS) {
    const d = draftAt(train, anchor, width);
    if (!d) continue;
    const proof = backtest(symbol, train, d.targets);
    if (!best || proof.planPct > best.train.planPct)
      best = { targets: d.targets, sigmaPct: d.sigmaPct, width, train: proof };
  }
  return best;
}

/** The referee's call for an A/B proof: plan return decides, under 0.05 pts is a tie. */
export function compareProofs(
  a: Pick<BacktestResult, 'planPct'>,
  b: Pick<BacktestResult, 'planPct'>,
): { winner: 'a' | 'b' | 'tie'; margin: number } {
  const margin = Math.round((a.planPct - b.planPct) * 100) / 100;
  return { winner: Math.abs(margin) < 0.05 ? 'tie' : margin > 0 ? 'a' : 'b', margin };
}
