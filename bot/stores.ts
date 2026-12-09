import type { Store } from '../lib/types.ts';

// Todas usan VTEX y tienen el catálogo público. Para sumar otra tienda VTEX, agregá una línea.
export const STORES: Store[] = [
  { id: 'grid', name: 'Grid', url: 'https://www.grid.com.ar' },
  { id: 'sportline', name: 'Sportline', url: 'https://www.sportline.com.ar' },
  { id: 'sportotal', name: 'Sportotal', url: 'https://www.sportotal.com.ar' },
  { id: 'underarmour', name: 'Under Armour', url: 'https://www.underarmour.com.ar' },
  { id: 'fila', name: 'Fila', url: 'https://tienda.fila.com.ar' },
  { id: 'champion', name: 'Champion', url: 'https://www.championstore.com.ar' },
  { id: 'levis', name: "Levi's", url: 'https://www.levi.com.ar' },
];
