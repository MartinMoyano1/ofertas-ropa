export const MIN_DISCOUNT = 30;

export const CATEGORIES = [
  'Zapatillas', 'Botines', 'Otro calzado', 'Remeras', 'Buzos', 'Camperas',
  'Pantalones', 'Shorts', 'Calzas', 'Accesorios', 'Otra ropa',
] as const;

export type Category = (typeof CATEGORIES)[number];
export type Gender = 'Hombre' | 'Mujer' | 'Niños' | 'Unisex';

export type Store = { id: string; name: string; url: string };

export type Offer = {
  id: string;
  store: string;
  brand: string;
  name: string;
  category: Category;
  gender: Gender;
  url: string;
  image: string;
  price: number;
  listPrice: number;
  discount: number;
  sizes: string[];
  /** Nunca estuvo tan barato desde que lo seguimos. */
  lowest: boolean;
  /** El precio "de antes" subió hace poco: el descuento puede ser mentira. */
  inflated: boolean;
};

export type PricePoint = { date: string; price: number; list: number };

export type Snapshot = { updatedAt: string; offers: Offer[] };
