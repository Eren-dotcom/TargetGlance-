import { describe, expect, it } from 'vitest';
import { draftPlan, optimizePlan, OPTIMIZE_WIDTHS } from '../src/core/autoplan.ts';
import { backtest } from '../src/core/backtest.ts';
import type { Candle } from '../src/core/candles.ts';
import { monteCarlo, mulberry32 } from '../src/core/montecarlo.ts';
import { validateTargets, type Targets } from '../src/core/targets.ts';

/**
 * Round twelve, the Proof Lab. Monte Carlo must be reproducible (seeded), honest on
 * a dead-flat asset (nothing fires, nothing beats holding), and the optimizer must
 * never lose to the standard draft on the data it was fitted on — width 1 is always
 * in its own sweep.
 */
const DAY = 86_400_000;
const series = (closes: number[]): Candle[] =>
  closes.map((c, i) => {
    const o = i === 0 ? c : closes[i - 1]!;
    return { t: 1_700_000_000_000 + i * DAY, o, h: Math.max(o, c), l: Math.min(o, c), c };
  });
const alternating = (start: number, pct: number, days = 22): Candle[] => {
  const closes = [start];
  for (let i = 1; i < days; i++) closes.push(closes[i - 1]! * (i % 2 ? 1 + pct : 1 - pct));
  return series(closes);
};
const ZONES: Targets = { buy: { low: 96, high: 98 }, sell: { low: 104, high: 106 }, stop: 94 };

describe('mulberry32', () => {
  it('is deterministic and bounded', () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    const seqA = Array.from({ length: 5 }, () => a());
    expect(seqA).toEqual(Array.from({ length: 5 }, () => b()));
    expect(seqA.every((v) => v >= 0 && v < 1)).toBe(true);
  });
});

describe('monteCarlo', () => {
  it('on a flat asset: nothing fires, nothing beats holding, all zeros', () => {
    const flat = series(Array.from({ length: 22 }, () => 100));
    const mc = monteCarlo('FLAT', flat, ZONES, 100);
    expect(mc).not.toBeNull();
    expect(mc).toMatchObject({ runs: 100, beatHoldPct: 0, medianPlanPct: 0, worstPlanPct: 0, firedPct: 0 });
  });

  it('is reproducible: same data and seed, same verdict', () => {
    const candles = alternating(100, 0.02);
    expect(monteCarlo('ALT', candles, ZONES, 200)).toEqual(monteCarlo('ALT', candles, ZONES, 200));
  });

  it('fires in a healthy share of shuffled months when zones bracket the walk', () => {
    const mc = monteCarlo('ALT', alternating(100, 0.02), ZONES, 200)!;
    expect(mc.firedPct).toBeGreaterThan(20);
    expect(mc.beatHoldPct).toBeGreaterThanOrEqual(0);
    expect(mc.beatHoldPct).toBeLessThanOrEqual(100);
    expect(mc.worstPlanPct).toBeLessThanOrEqual(mc.medianPlanPct);
  });

  it('refuses a window too short to shuffle', () => {
    expect(monteCarlo('X', series([100, 101, 102]), ZONES, 10)).toBeNull();
  });
});

describe('optimizePlan', () => {
  it('picks a swept width and never loses to the standard draft in-sample', () => {
    const train = alternating(100, 0.02);
    const opt = optimizePlan('ALT', train);
    expect(opt).not.toBeNull();
    expect(OPTIMIZE_WIDTHS).toContain(opt!.width);
    expect(validateTargets(opt!.targets, 100)).toEqual([]);
    const standard = draftPlan(train, 100)!;
    const standardTrain = backtest('ALT', train, standard.targets);
    expect(opt!.train.planPct).toBeGreaterThanOrEqual(standardTrain.planPct);
  });

  it('returns null without enough history', () => {
    expect(optimizePlan('X', series([100, 99, 101]))).toBeNull();
  });
});
