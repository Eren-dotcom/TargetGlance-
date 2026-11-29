import { describe, expect, it } from 'vitest';
import { backtest, proofLine } from '../src/core/backtest.ts';
import { discipline, disciplineLine } from '../src/core/discipline.ts';
import type { Candle } from '../src/core/candles.ts';
import type { Targets } from '../src/core/targets.ts';
import type { Trade } from '../src/core/paper.ts';

/**
 * Round nine: the proof. The backtest must replay the live engine, not a second
 * opinion of it — so these series are built to cross zones the way live prices do,
 * in sub-7% daily steps (past that, the engine's own wild-move hold applies, live
 * and in proof alike).
 */
const T: Targets = { buy: { low: 118, high: 122 }, sell: { low: 148, high: 152 }, stop: 110 };
const DAY = 86_400_000;
const series = (closes: number[]): Candle[] =>
  closes.map((c, i) => {
    const o = i === 0 ? c : closes[i - 1]!;
    return { t: 1_700_000_000_000 + i * DAY, o, h: Math.max(o, c), l: Math.min(o, c), c };
  });

describe('backtest', () => {
  it('buys the dip, ladders out in two tranches, and reports honest numbers', () => {
    // 130 → dip to 121 (buy 4) → 140 (rung 1: sell 1) → 150 (final: sell 3) → drift to 126.
    const r = backtest('NVDA', series([130, 126, 121, 126, 133, 140, 147, 150, 141, 133, 126]), T);
    expect(r.buys).toBe(1);
    expect(r.sells).toBe(2);
    expect(r.stopOuts).toBe(0);
    expect(r.open).toBe(false);
    expect(r.trades.map((t) => [t.side, t.qty, t.price])).toEqual([
      ['BUY', 4, 121],
      ['SELL', 1, 140],
      ['SELL', 3, 150],
    ]);
    // 10000 − 484 + 140 + 450 = 10106; holding 130 → 126 lost money the plan did not.
    expect(r.finalEquity).toBe(10106);
    expect(r.planPct).toBe(1.06);
    expect(r.holdPct).toBe(-3.08);
    expect(r.planPct).toBeGreaterThan(r.holdPct);
    expect(proofLine(r)).toContain('PLAN +1.1% VS HOLD -3.1%');
  });

  it('honors the stop and closes the position', () => {
    const r = backtest('NVDA', series([130, 121, 115, 109, 112]), T);
    expect(r.buys).toBe(1);
    expect(r.stopOuts).toBe(1);
    expect(r.open).toBe(false);
    expect(r.trades.at(-1)).toMatchObject({ side: 'SELL', reason: 'stop', price: 109, qty: 4 });
    expect(r.finalEquity).toBe(9952);
  });

  it('does not fake a buy when the window opens inside the zone (baseline rule)', () => {
    const r = backtest('NVDA', series([120, 121, 119, 120]), T);
    expect(r.buys).toBe(0);
    expect(r.trades).toHaveLength(0);
  });

  it('handles an empty window without inventing numbers', () => {
    const r = backtest('NVDA', [], T);
    expect(r.points).toBe(0);
    expect(r.finalEquity).toBe(10_000);
    expect(r.planPct).toBe(0);
  });
});

describe('discipline', () => {
  const tr = (reason: Trade['reason'], side: Trade['side'] = 'BUY'): Trade => ({
    symbol: 'NVDA', side, qty: 1, price: 100, reason, pnl: 0, ts: '2026-11-28T00:00:00.000Z',
  });

  it('grades zone and stop trades as on-plan, manual trades as the impulse', () => {
    const d = discipline([tr('zone'), tr('zone', 'SELL'), tr('stop', 'SELL'), tr('manual')]);
    expect(d).toEqual({ score: 75, total: 4, onPlan: 3, manual: 1, stopsHonored: 1 });
    expect(disciplineLine(d)).toBe('DISCIPLINE 75 · 3/4 ON-PLAN · 1 STOP HONORED');
  });

  it('refuses to grade an empty journal', () => {
    const d = discipline([]);
    expect(d.score).toBeNull();
    expect(disciplineLine(d)).toContain('NO TRADES YET');
  });
});
