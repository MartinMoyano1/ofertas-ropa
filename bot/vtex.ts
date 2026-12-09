import { discountOf, toOffer, type VtexProduct } from '../lib/normalize.ts';
import { MIN_DISCOUNT, type Offer, type Store } from '../lib/types.ts';

const PAGE = 50;
const MAX_FROM = 2500; // VTEX no deja paginar más allá
const PATIENCE = 3; // páginas seguidas sin descuentos antes de cortar (el orden no es perfecto)
const PAUSE_MS = 300; // para no saturar a las tiendas

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function fetchPage(url: string): Promise<{ products: VtexProduct[]; total: number }> {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { accept: 'application/json', 'user-agent': 'ofertas-ropa-bot/1.0' },
        signal: AbortSignal.timeout(30_000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const total = Number(res.headers.get('resources')?.split('/')[1] ?? 0);
      return { products: (await res.json()) as VtexProduct[], total };
    } catch (e) {
      if (attempt === 3) throw e;
      await sleep(2000 * attempt);
    }
  }
}

const hasDiscount = (p: VtexProduct) =>
  (p.items ?? []).some((sku) => {
    const o = sku.sellers?.[0]?.commertialOffer;
    return o && discountOf(o.Price, o.ListPrice) >= MIN_DISCOUNT;
  });

/**
 * Recorre la tienda de mayor a menor descuento. Si hay más ofertas que las que VTEX
 * deja paginar, divide la búsqueda por rango de precio.
 */
export async function crawlStore(store: Store): Promise<Offer[]> {
  const offers = new Map<string, Offer>();

  async function crawlRange(low: number, high: number): Promise<void> {
    const range = low === 0 && high >= 100_000_000 ? '' : `&fq=P:[${low} TO ${high}]`;
    let dry = 0;
    for (let from = 0; from <= MAX_FROM; from += PAGE) {
      const { products, total } = await fetchPage(
        `${store.url}/api/catalog_system/pub/products/search?O=OrderByBestDiscountDESC&_from=${from}&_to=${from + PAGE - 1}${encodeURI(range)}`,
      );
      for (const p of products) {
        const offer = toOffer(p, store);
        if (offer) offers.set(offer.id, offer);
      }
      dry = products.some(hasDiscount) ? 0 : dry + 1;
      await sleep(PAUSE_MS);
      if (dry >= PATIENCE || products.length === 0 || from + PAGE >= total) return;
    }
    if (high - low <= 1) return;
    // Corte geométrico: hay muchos más productos baratos que caros.
    const middle = high >= 100_000_000 && low === 0 ? 60_000 : Math.floor((low + high) / 2);
    await crawlRange(low, middle);
    await crawlRange(middle + 1, high);
  }

  await crawlRange(0, 100_000_000);
  return [...offers.values()];
}
