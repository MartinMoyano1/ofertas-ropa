import type { PricePoint } from './types.ts';

const DAYS_FOR_LOWEST = 7;
const INFLATION_THRESHOLD = 1.15;

/** Compara el precio de hoy con lo registrado en días anteriores. */
export function badges(past: PricePoint[], today: { price: number; list: number }) {
  if (past.length === 0) return { lowest: false, inflated: false };
  const recent = past.slice(-30);
  const lowest =
    past.length >= DAYS_FOR_LOWEST && today.price < Math.min(...past.map((p) => p.price));
  const inflated = today.list > Math.min(...recent.map((p) => p.list)) * INFLATION_THRESHOLD;
  return { lowest, inflated };
}
