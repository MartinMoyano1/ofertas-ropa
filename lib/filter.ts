import type { Offer } from './types.ts';

export const isFootwear = (o: Offer) =>
  o.category === 'Zapatillas' || o.category === 'Botines' || o.category === 'Otro calzado';

export type Query = {
  size?: string;
  /** Para que el talle 40 de zapatillas no mezcle pantalones 40. */
  group?: string;
  category?: string;
  brand?: string;
  gender?: string;
  store?: string;
  text?: string;
  min?: number;
  sort?: string;
};

const LETTERS = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '2XL', 'XXXL', '3XL', '4XL'];

export function sortSizes(sizes: string[]): string[] {
  const rank = (s: string): [number, number] => {
    const letter = LETTERS.indexOf(s);
    if (letter >= 0) return [0, letter];
    const n = parseFloat(s);
    return Number.isNaN(n) ? [2, 0] : [1, n];
  };
  return [...sizes].sort((a, b) => {
    const [ga, va] = rank(a);
    const [gb, vb] = rank(b);
    return ga - gb || va - vb || a.localeCompare(b);
  });
}

const plain = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

export function filterOffers(offers: Offer[], q: Query): Offer[] {
  const words = plain(q.text ?? '').split(/\s+/).filter(Boolean);
  const matches = offers.filter(
    (o) =>
      (!q.size || o.sizes.includes(q.size)) &&
      (!q.group || isFootwear(o) === (q.group === 'calzado')) &&
      (!q.category || o.category === q.category) &&
      (!q.brand || o.brand === q.brand) &&
      (!q.store || o.store === q.store) &&
      // Lo unisex le sirve tanto a hombres como a mujeres.
      (!q.gender || o.gender === q.gender || (o.gender === 'Unisex' && q.gender !== 'Niños')) &&
      (!q.min || o.discount >= q.min) &&
      words.every((w) => plain(`${o.name} ${o.brand}`).includes(w)),
  );
  // Los descuentos sospechosos van al final.
  return matches.sort((a, b) =>
    q.sort === 'precio'
      ? a.price - b.price
      : Number(a.inflated) - Number(b.inflated) || b.discount - a.discount || a.price - b.price,
  );
}
