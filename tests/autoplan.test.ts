import { describe, expect, it } from 'vitest';
import { compareProofs, dailySigma, draftPlan } from '../src/core/autoplan.ts';
import type { Candle } from '../src/core/candles.ts';
import { validateTargets } from '../src/core/targets.ts';

/**
 * Round eleven: the machine drafts, the engine referees. The draft must be a plan
 * the app itself would accept, sized by how the asset really moved — a calm asset
 * gets tight zones, a wild one gets room.
 */
const DAY = 86_400_000;
const series = (closes: number[]): Candle[] =>
  closes.map((c, i) => {
    const o = i === 0 ? c : closes[i - 1]!;
    return { t: 1_700_000_000_000 + i * DAY, o, h: Math.max(o, c), l: Math.min(o, c), c };
  });
/** Closes that alternate ±pct every day: sigma is that pct, by construction. */
const alternating = (start: number, pct: number, days = 22): Candle[] => {
  const closes = [start];
  for (let i = 1; i < days; i++) closes.push(closes[i - 1]! * (i % 2 ? 1 + pct : 1 - pct));
  return series(closes);
};

describe('autoplan', () => {
  it('measures daily sigma from closes', () => {
    const s = dailySigma(alternating(100, 0.02));
    expect(s).not.toBeNull();
    expect(Math.abs(s! - 0.02)).toBeLessThan(0.002);
    expect(dailySigma(series([100, 101, 102]))).toBeNull();
  });

  it('drafts a valid plan around the price, in sigma steps', () => {
    const candles = alternating(100, 0.02);
    const d = draftPlan(candles, 100);
    expect(d).not.toBeNull();
    expect(d!.sigmaPct).toBeCloseTo(2, 0);
    // buy 1–2σ under, sell 2–3σ over, stop 3σ under, at σ ≈ 2% (compounding
    // shaves the measured σ a hair under the nominal 2%, so compare loosely)
    expect(d!.targets.buy.low).toBeCloseTo(96, 0);
    expect(d!.targets.buy.high).toBeCloseTo(98, 0);
    expect(d!.targets.sell.low).toBeCloseTo(104, 0);
    expect(d!.targets.sell.high).toBeCloseTo(106, 0);
    expect(d!.targets.stop).toBeCloseTo(94, 0);
    expect(validateTargets(d!.targets, 100)).toEqual([]);
  });

  it('gives a wild asset wider zones than a calm one', () => {
    const calm = draftPlan(alternating(100, 0.01), 100)!;
    const wild = draftPlan(alternating(100, 0.05), 100)!;
    expect(wild.targets.sell.low - 100).toBeGreaterThan(calm.targets.sell.low - 100);
    expect(100 - wild.targets.stop!).toBeGreaterThan(100 - calm.targets.stop!);
  });

  it('refuses to draft without enough history', () => {
    expect(draftPlan(series([100, 99, 101]), 100)).toBeNull();
    expect(draftPlan(alternating(100, 0.02), 0)).toBeNull();
  });
});

describe('compareProofs', () => {
  it('calls the winner by plan return, with a tie band', () => {
    expect(compareProofs({ planPct: 3.2 }, { planPct: -1.1 })).toEqual({ winner: 'a', margin: 4.3 });
    expect(compareProofs({ planPct: -2 }, { planPct: 1 })).toEqual({ winner: 'b', margin: -3 });
    expect(compareProofs({ planPct: 1.02 }, { planPct: 1 })).toEqual({ winner: 'tie', margin: 0.02 });
  });
});
