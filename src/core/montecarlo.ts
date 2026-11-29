import { backtest } from './backtest.ts';
import type { Candle } from './candles.ts';
import type { Targets } from './targets.ts';

/**
 * Monte Carlo proof: one historical month is a single path the market happened to
 * take. This grades the same plan on many synthetic months instead — each one starts
 * at today's close and applies the real month's daily returns in a shuffled order
 * (bootstrap), replayed through the untouched live engine. A stress test drawn from
 * the asset's own moves, not a forecast.
 *
 * mulberry32: a tiny seeded RNG, so a run is reproducible — same data, same answer,
 * in the UI, in tests, and in front of a judge.
 */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2_79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

export interface MonteCarloResult {
  runs: number;
  /** % of synthetic months where the plan beat simply holding. */
  beatHoldPct: number;
  medianPlanPct: number;
  /** 10th percentile plan return — the bad-luck case, short of the single worst. */
  p10PlanPct: number;
  worstPlanPct: number;
  medianHoldPct: number;
  /** % of synthetic months where the plan traded at all. */
  firedPct: number;
}

const round2 = (n: number): number => Math.round(n * 100) / 100;
const quantile = (sorted: number[], q: number): number => sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))]!;

export function monteCarlo(
  symbol: string,
  candles: Candle[],
  targets: Targets,
  runs = 1000,
  seed = 0x7a29,
): MonteCarloResult | null {
  const closes = candles.map((c) => c.c).filter((c) => c > 0);
  if (closes.length < 6 || runs < 1) return null;
  const rets: number[] = [];
  for (let i = 1; i < closes.length; i++) rets.push(closes[i]! / closes[i - 1]! - 1);
  const rand = mulberry32(seed);
  const start = closes.at(-1)!;
  const t0 = candles.at(-1)!.t;
  const stepMs = candles.length > 1 ? candles[1]!.t - candles[0]!.t : 86_400_000;
  const plans: number[] = [];
  const holds: number[] = [];
  let beats = 0;
  let fired = 0;
  for (let r = 0; r < runs; r++) {
    let price = start;
    const path: Candle[] = [{ t: t0, o: price, h: price, l: price, c: price }];
    for (let i = 1; i < closes.length; i++) {
      const prev = price;
      price *= 1 + rets[Math.floor(rand() * rets.length)]!;
      path.push({ t: t0 + i * stepMs, o: prev, h: Math.max(prev, price), l: Math.min(prev, price), c: price });
    }
    const res = backtest(symbol, path, targets);
    plans.push(res.planPct);
    holds.push(res.holdPct);
    if (res.planPct > res.holdPct) beats++;
    if (res.buys > 0) fired++;
  }
  const sortedPlans = [...plans].sort((a, b) => a - b);
  const sortedHolds = [...holds].sort((a, b) => a - b);
  return {
    runs,
    beatHoldPct: round2((beats / runs) * 100),
    medianPlanPct: round2(quantile(sortedPlans, 0.5)),
    p10PlanPct: round2(quantile(sortedPlans, 0.1)),
    worstPlanPct: round2(sortedPlans[0]!),
    medianHoldPct: round2(quantile(sortedHolds, 0.5)),
    firedPct: round2((fired / runs) * 100),
  };
}

/** The one-line Monte Carlo verdict, same shape as the other proof lines. */
export function monteCarloLine(mc: MonteCarloResult): string {
  const s = (n: number): string => `${n > 0 ? '+' : ''}${n.toFixed(1)}%`;
  return `MONTE CARLO · ${mc.runs} MONTHS · PLAN BEAT HOLD ${mc.beatHoldPct.toFixed(0)}% · MEDIAN ${s(mc.medianPlanPct)} · WORST ${s(mc.worstPlanPct)}`;
}
