import { merge } from '../lib/merge.ts';
import { loadRows, saveRows } from '../lib/storage.ts';
import { STORES } from './stores.ts';
import { crawlStore } from './vtex.ts';

const now = new Date();
// Fecha de Argentina (UTC-3) para el historial.
const today = new Date(now.getTime() - 3 * 3_600_000).toISOString().slice(0, 10);

const results = await Promise.all(
  STORES.map(async (store) => {
    try {
      const offers = await crawlStore(store);
      console.log(`✔ ${store.name}: ${offers.length} ofertas`);
      return { store: store.name, offers };
    } catch (e) {
      console.error(`✘ ${store.name}: ${(e as Error).message}`);
      return { store: store.name, offers: [] };
    }
  }),
);

// Cero ofertas casi seguro es una falla: mejor conservar lo de ayer.
const ok = results.filter((r) => r.offers.length > 0);
if (ok.length === 0) {
  console.error('Ninguna tienda respondió. No se guardó nada.');
  process.exit(1);
}

const found = ok.flatMap((r) => r.offers);
await saveRows(merge(await loadRows(), found, ok.map((r) => r.store), today), now.toISOString());
console.log(`Listo: ${found.length} ofertas de ${ok.length}/${STORES.length} tiendas.`);
