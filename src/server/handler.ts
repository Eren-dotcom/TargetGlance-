import { SYMBOLS, knownSymbols } from '../core/symbols.ts';
import { MAX_BODY, isStateKey, type Store } from './store.ts';
import { validateWrite } from '../core/state.ts';
import { RESET_JUDGE, candlesFor, judge, probe, quotesNow, type JudgeState } from './quotes.ts';
import { keyStatus } from './provider.ts';
import { backtest } from '../core/backtest.ts';
import { compareProofs, draftPlan, optimizePlan } from '../core/autoplan.ts';
import { monteCarlo } from '../core/montecarlo.ts';
import { asTargetMap } from '../core/state.ts';
import { defaultTargets } from '../core/targets.ts';
import { RANGES, type Range } from '../core/candles.ts';
import type { SessionOverride } from '../core/session.ts';

const SESSIONS: SessionOverride[] = ['auto', 'LIVE', 'PRE', 'AH', 'CLOSED'];
/** A simulation outside this band is not a market move; it is a way to overflow the UI. */
const MAX_SIM_PCT = 90;

export interface Req {
  method: string;
  pathname: string;
  query: URLSearchParams;
  body: string;
}

export interface Res {
  status: number;
  json: unknown;
}

const ok = (json: unknown, status = 200): Res => ({ status, json });
const bad = (message: string, status = 400): Res => ({ status, json: { error: message } });

/**
 * Framework-free router, mounted by Vite middleware in dev and by a 20-line Node
 * server for anyone who wants the proxy on its own port. One implementation, two hosts.
 */
export async function handle(req: Req, store: Store): Promise<Res> {
  const { method, pathname, query } = req;

  if (pathname === '/health') return ok({ ok: true, ts: new Date().toISOString() });

  if (pathname === '/api/quotes' && method === 'GET') {
    const raw = (query.get('symbols') ?? '').split(',').filter(Boolean);
    if (!raw.length) return bad('symbols is required');
    const symbols = knownSymbols(raw);
    if (!symbols.length) return bad(`no known symbols in: ${raw.join(',')}`);
    return ok(await quotesNow(symbols));
  }

  if (pathname === '/api/symbols') return ok(SYMBOLS);

  if (pathname === '/api/candles' && method === 'GET') {
    const raw = (query.get('symbols') ?? '').split(',').filter(Boolean);
    if (!raw.length) return bad('symbols is required');
    const symbols = knownSymbols(raw);
    if (!symbols.length) return bad(`no known symbols in: ${raw.join(',')}`);
    const asked = query.get('range') ?? '1D';
    // An unknown range is a typo, not a request to fetch something arbitrary upstream.
    if (!RANGES.includes(asked as Range)) return bad(`range must be one of ${RANGES.join(', ')}`);
    return ok(await Promise.all(symbols.map((s) => candlesFor(s, asked as Range))));
  }

  if (pathname === '/api/probe' && method === 'GET') return ok(await probe());

  // Plan proof: replay the stored targets over the 1M daily closes with the live engine.
  // Targets come from the same store the glasses read — the proof grades the actual plan,
  // not a copy of it. No saved plan yet → the same defaults the app would have used.
  if (pathname === '/api/backtest' && method === 'GET') {
    const raw = (query.get('symbol') ?? '').toUpperCase();
    const [symbol] = knownSymbols([raw]);
    if (!symbol) return bad(`unknown symbol: ${raw || '(missing)'}`);
    const history = await candlesFor(symbol, '1M');
    const saved = asTargetMap(store.get('targets'))[symbol];
    let targets = saved;
    if (!targets) {
      const [q] = await quotesNow([symbol]);
      targets = defaultTargets(q?.price ?? history.candles.at(-1)?.c ?? 0);
    }
    const result = backtest(symbol, history.candles, targets);
    return ok({ ...result, step: history.step, source: history.source, mock: history.mock, targets });
  }

  // Auto-plan, walk-forward: the draft is built ONLY from the first half of the window
  // (volatility + anchor price at the split) and graded by the same replay over the
  // second half — the draft never sees the days it is graded on. Grading a plan drafted
  // around today's price on last month's bars would be rigged: in a trending month
  // those zones sit outside the whole replay.
  if (pathname === '/api/autoplan' && method === 'GET') {
    const raw = (query.get('symbol') ?? '').toUpperCase();
    const [symbol] = knownSymbols([raw]);
    if (!symbol) return bad(`unknown symbol: ${raw || '(missing)'}`);
    const history = await candlesFor(symbol, '1M');
    const half = Math.floor(history.candles.length / 2);
    const draftCandles = history.candles.slice(0, half + 1);
    const anchor = draftCandles.at(-1)?.c ?? 0;
    const draft = draftPlan(draftCandles, anchor);
    if (!draft) return bad(`not enough history to draft a plan for ${symbol}`);
    const [q] = await quotesNow([symbol]);
    const proof = backtest(symbol, history.candles.slice(half), draft.targets);
    return ok({
      symbol,
      price: q?.price ?? history.candles.at(-1)?.c ?? 0,
      anchor,
      sigmaPct: draft.sigmaPct,
      targets: draft.targets,
      proof,
      step: history.step,
      source: history.source,
      mock: history.mock,
    });
  }

  // A/B proof: the user's zones (or the defaults) against the walk-forward auto-draft,
  // both graded on the same second half — the referee is the replay, not an opinion.
  if (pathname === '/api/abproof' && method === 'GET') {
    const raw = (query.get('symbol') ?? '').toUpperCase();
    const [symbol] = knownSymbols([raw]);
    if (!symbol) return bad(`unknown symbol: ${raw || '(missing)'}`);
    const history = await candlesFor(symbol, '1M');
    const [q] = await quotesNow([symbol]);
    const price = q?.price ?? history.candles.at(-1)?.c ?? 0;
    const half = Math.floor(history.candles.length / 2);
    const draftCandles = history.candles.slice(0, half + 1);
    const draft = draftPlan(draftCandles, draftCandles.at(-1)?.c ?? 0);
    if (!draft) return bad(`not enough history to draft a plan for ${symbol}`);
    const saved = asTargetMap(store.get('targets'))[symbol];
    const aTargets = saved ?? defaultTargets(price);
    const gradeOn = history.candles.slice(half);
    const a = backtest(symbol, gradeOn, aTargets);
    const b = backtest(symbol, gradeOn, draft.targets);
    return ok({
      symbol,
      a: { label: saved ? 'your zones' : 'default zones', targets: aTargets, proof: a },
      b: { label: 'auto-draft', targets: draft.targets, proof: b },
      ...compareProofs(a, b),
      step: history.step,
      source: history.source,
      mock: history.mock,
    });
  }

  // Monte Carlo: the saved (or default) plan graded on synthetic months bootstrapped
  // from the window's own daily returns, starting at today's close. Seeded, so the
  // same data always gives the same verdict.
  if (pathname === '/api/montecarlo' && method === 'GET') {
    const raw = (query.get('symbol') ?? '').toUpperCase();
    const [symbol] = knownSymbols([raw]);
    if (!symbol) return bad(`unknown symbol: ${raw || '(missing)'}`);
    const history = await candlesFor(symbol, '1M');
    const saved = asTargetMap(store.get('targets'))[symbol];
    let targets = saved;
    if (!targets) {
      const [q] = await quotesNow([symbol]);
      targets = defaultTargets(q?.price ?? history.candles.at(-1)?.c ?? 0);
    }
    const runs = Math.min(2000, Math.max(50, Number(query.get('runs') ?? 1000) || 1000));
    const mc = monteCarlo(symbol, history.candles, targets, runs);
    if (!mc) return bad(`not enough history to simulate ${symbol}`);
    return ok({ symbol, targets, points: history.candles.length, ...mc, source: history.source, mock: history.mock });
  }

  // Optimizer: fit the draft width on the first half, grade the winner on the second
  // half it never saw. Both grades ship in the response — in-sample and out-of-sample,
  // labelled, never blended.
  if (pathname === '/api/optimize' && method === 'GET') {
    const raw = (query.get('symbol') ?? '').toUpperCase();
    const [symbol] = knownSymbols([raw]);
    if (!symbol) return bad(`unknown symbol: ${raw || '(missing)'}`);
    const history = await candlesFor(symbol, '1M');
    const half = Math.floor(history.candles.length / 2);
    const opt = optimizePlan(symbol, history.candles.slice(0, half + 1));
    if (!opt) return bad(`not enough history to optimize a plan for ${symbol}`);
    const [q] = await quotesNow([symbol]);
    const proof = backtest(symbol, history.candles.slice(half), opt.targets);
    return ok({
      symbol,
      price: q?.price ?? history.candles.at(-1)?.c ?? 0,
      anchor: history.candles[half]?.c ?? 0,
      sigmaPct: opt.sigmaPct,
      width: opt.width,
      targets: opt.targets,
      train: opt.train,
      proof,
      step: history.step,
      source: history.source,
      mock: history.mock,
    });
  }

  // Which providers are loaded — a mask, never the key. Safe for the companion page.
  if (pathname === '/api/providers' && method === 'GET') return ok(keyStatus());

  if (pathname.startsWith('/api/state/')) {
    const key = pathname.slice('/api/state/'.length);
    if (!isStateKey(key)) return bad(`unknown state key: ${key}`);
    if (method === 'GET') return ok(store.get(key) ?? null);
    if (method === 'PUT') {
      if (req.body.length > MAX_BODY) return bad('body too large', 413);
      let value: unknown;
      try {
        value = JSON.parse(req.body || 'null');
      } catch {
        return bad('body must be JSON');
      }
      // Reject a bad shape at the door: storing it would only move the crash into the app.
      const problem = validateWrite(key, value);
      if (problem) return bad(problem, 422);
      return ok(store.set(key, value));
    }
    return bad('method not allowed', 405);
  }

  if (pathname === '/api/judge') {
    if (method === 'GET') return ok(judge);
    if (method !== 'POST') return bad('method not allowed', 405);
    if (req.body.length > MAX_BODY) return bad('body too large', 413);
    let patch: Partial<JudgeState> & { reset?: boolean; resetState?: boolean };
    try {
      patch = JSON.parse(req.body || '{}');
    } catch {
      return bad('body must be JSON');
    }
    if (patch.reset) Object.assign(judge, RESET_JUDGE());
    if (patch.resetState) store.reset();
    if (typeof patch.mock === 'boolean') judge.mock = patch.mock;
    if (typeof patch.forceStale === 'boolean') judge.forceStale = patch.forceStale;
    if (patch.session) judge.session = SESSIONS.includes(patch.session as SessionOverride) ? (patch.session as SessionOverride) : 'auto';
    if (patch.sim) {
      // Only allowlisted symbols, only finite numbers inside a sane band: the sim table is
      // another trust boundary, and 1e308 would overflow every formatted price.
      judge.sim = Object.fromEntries(
        Object.entries(patch.sim).flatMap(([s, v]) => {
          const pct = Number(v);
          if (!(s in SYMBOLS) || !Number.isFinite(pct) || Math.abs(pct) > MAX_SIM_PCT) return [];
          return [[s, pct] as const];
        }),
      );
    }
    return ok(judge);
  }

  return bad('not found', 404);
}
