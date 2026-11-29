import { freshAlertState, pollAlert, type AlertState } from './alerts.ts';
import { buy, canAfford, emptyBook, equity, ladderFor, returnPct, sell, sizeQty, trancheQty, type Book, type Trade } from './paper.ts';
import type { Candle } from './candles.ts';
import type { Targets } from './targets.ts';

export interface BacktestResult {
  symbol: string;
  /** Bars replayed (daily closes for the 1M range). */
  points: number;
  from: number;
  to: number;
  buys: number;
  sells: number;
  stopOuts: number;
  trades: Trade[];
  /** Paper equity at the last close, position marked to market. */
  finalEquity: number;
  /** The plan's return over the window, %. */
  planPct: number;
  /** Buy at the first close and simply hold, %. */
  holdPct: number;
  /** Still holding when the window ends. */
  open: boolean;
}

/**
 * Prove the plan before it can alert you: replay the SAME crossing engine the glasses
 * run live (pollAlert, untouched) over historical closes, executing on the SAME paper
 * book (buy/sell/sizeQty/ladderFor, untouched). Nothing here re-implements a rule —
 * if the live app changes its mind about what a crossing is, the proof changes too.
 *
 * The first bar is a baseline, exactly like the glasses' wake-up poll: a window that
 * opens inside a zone has not crossed into it, so it proves nothing.
 */
export function backtest(symbol: string, candles: Candle[], targets: Targets, cash = 10_000): BacktestResult {
  const bars = candles.filter((c) => c.c > 0);
  const trades: Trade[] = [];
  let book: Book = emptyBook(cash);
  let state: AlertState = freshAlertState();
  let stopOuts = 0;

  bars.forEach((bar, i) => {
    const pos = book.positions[symbol];
    const holds = Boolean(pos && pos.qty > 0);
    const prevClose = i > 0 ? bars[i - 1]!.c : bar.c;
    const res = pollAlert(state, {
      symbol,
      price: bar.c,
      changePct: prevClose > 0 ? Math.round(((bar.c - prevClose) / prevClose) * 10_000) / 100 : 0,
      targets,
      rungs: holds ? ladderFor(pos!.avgCost, targets.sell.low) : [],
      stop: holds ? targets.stop : null,
      holds,
      held: pos?.qty ?? 0,
      now: bar.t,
      baseline: i === 0,
    });
    state = res.state;
    if (!res.alert) return;

    const at = new Date(bar.t);
    if (res.alert.stop) {
      const out = sell(book, symbol, pos!.qty, bar.c, 'stop', at);
      book = out.book;
      trades.push(out.trade);
      stopOuts++;
    } else if (res.alert.zone === 'buy' && !holds) {
      const qty = sizeQty(symbol, book.cash, bar.c);
      if (canAfford(symbol, qty, bar.c, book)) {
        const out = buy(book, symbol, qty, bar.c, 'zone', at);
        book = out.book;
        trades.push(out.trade);
      }
    } else if (res.alert.zone === 'sell' && holds) {
      const qty = res.alert.final ? pos!.qty : trancheQty(symbol, pos!.qty);
      const out = sell(book, symbol, qty, bar.c, 'zone', at);
      book = out.book;
      trades.push(out.trade);
    }
  });

  const last = bars.at(-1);
  const first = bars[0];
  const finalEquity = last ? equity(book, { [symbol]: last.c }) : cash;
  const pos = book.positions[symbol];
  return {
    symbol,
    points: bars.length,
    from: first?.t ?? 0,
    to: last?.t ?? 0,
    buys: trades.filter((t) => t.side === 'BUY').length,
    sells: trades.filter((t) => t.side === 'SELL' && t.reason !== 'stop').length,
    stopOuts,
    trades,
    finalEquity,
    planPct: returnPct(finalEquity, cash),
    holdPct: first && last && first.c > 0 ? Math.round(((last.c - first.c) / first.c) * 10_000) / 100 : 0,
    open: Boolean(pos && pos.qty > 0),
  };
}

/** One line for the glasses and the bot: "30D PROOF · 2 BUYS · PLAN +6.2% VS HOLD +1.1%". */
export function proofLine(r: BacktestResult): string {
  const signed = (n: number) => `${n >= 0 ? '+' : ''}${n.toFixed(1)}%`;
  return `PROOF · ${r.buys} BUY${r.buys === 1 ? '' : 'S'} · PLAN ${signed(r.planPct)} VS HOLD ${signed(r.holdPct)}${r.stopOuts ? ` · ${r.stopOuts} STOP${r.stopOuts === 1 ? '' : 'S'}` : ''}${r.open ? ' · STILL OPEN' : ''}`;
}
