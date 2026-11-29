import type { Trade } from './paper.ts';

export interface Discipline {
  /** 0–100, or null before the first trade: no grade for a plan never used. */
  score: number | null;
  total: number;
  /** Trades the plan made: zone alerts acted on, stops honored. */
  onPlan: number;
  /** Trades made by hand, outside any alert (Judge Mode seeds count here too). */
  manual: number;
  stopsHonored: number;
}

/**
 * The grade no ticker app gives: of everything you actually did, how much was the plan
 * you set in advance? Zone trades and stop exits are on-plan by construction — they can
 * only happen because an alert fired. Manual trades are the impulse, counted honestly
 * even when they came from the companion's seed button.
 */
export function discipline(trades: readonly Pick<Trade, 'reason'>[]): Discipline {
  const onPlan = trades.filter((t) => t.reason === 'zone' || t.reason === 'stop').length;
  const manual = trades.filter((t) => t.reason === 'manual').length;
  const total = trades.length;
  return {
    score: total ? Math.round((onPlan / total) * 100) : null,
    total,
    onPlan,
    manual,
    stopsHonored: trades.filter((t) => t.reason === 'stop').length,
  };
}

/** "DISCIPLINE 92 · 11/12 ON-PLAN" — or the invitation when there is nothing to grade. */
export function disciplineLine(d: Discipline): string {
  if (d.score === null) return 'DISCIPLINE — · NO TRADES YET';
  return `DISCIPLINE ${d.score} · ${d.onPlan}/${d.total} ON-PLAN${d.stopsHonored ? ` · ${d.stopsHonored} STOP${d.stopsHonored === 1 ? '' : 'S'} HONORED` : ''}`;
}
