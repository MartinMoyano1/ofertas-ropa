import { badges } from './history.ts';
import type { Offer, PricePoint } from './types.ts';

export type Row = { offer: Offer; history: PricePoint[]; active: boolean };
export type Rows = Record<string, Row>;

const HISTORY_LENGTH = 60;
const FORGET_AFTER_DAYS = 90;

const daysBetween = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / 86_400_000;

/**
 * Combina lo guardado con lo que se encontró hoy.
 * `okStores` son las tiendas que respondieron: las ofertas de las que fallaron no se tocan.
 */
export function merge(previous: Rows, found: Offer[], okStores: string[], date: string): Rows {
  const rows: Rows = {};

  for (const [id, row] of Object.entries(previous)) {
    const lastSeen = row.history.at(-1)?.date ?? date;
    if (daysBetween(lastSeen, date) > FORGET_AFTER_DAYS) continue;
    rows[id] = okStores.includes(row.offer.store) ? { ...row, active: false } : row;
  }

  for (const offer of found) {
    const past = (previous[offer.id]?.history ?? []).filter((p) => p.date !== date);
    const today = { price: offer.price, list: offer.listPrice };
    rows[offer.id] = {
      offer: { ...offer, ...badges(past, today) },
      history: [...past, { date, ...today }].slice(-HISTORY_LENGTH),
      active: true,
    };
  }

  return rows;
}
