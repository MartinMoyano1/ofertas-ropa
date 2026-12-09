import { MIN_DISCOUNT, type Category, type Gender, type Offer, type Store } from './types.ts';
import { sortSizes } from './filter.ts';

const plain = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

const BRAND_ALIASES: [RegExp, string][] = [
  [/^adidas/, 'Adidas'],
  [/^(air )?jordan/, 'Jordan'],
  [/^nike/, 'Nike'],
  [/^levi/, "Levi's"],
  [/^under ?armour/, 'Under Armour'],
  [/^new ?balance/, 'New Balance'],
  [/^new ?era/, 'New Era'],
  [/^(the )?north ?face/, 'The North Face'],
  [/^puma/, 'Puma'],
  [/^fila/, 'Fila'],
  [/^champion/, 'Champion'],
  [/^on( running)?$/, 'On'],
  [/^nba$/, 'NBA'],
  [/^mlb$/, 'MLB'],
  [/^dc( shoes)?$/, 'DC'],
];

export function normalizeBrand(brand: string, name: string): string {
  const b = plain(brand).trim();
  // Varias tiendas cargan Jordan como si fuera Nike.
  if (/^nike/.test(b) && /\bjordan\b/.test(plain(name))) return 'Jordan';
  for (const [pattern, label] of BRAND_ALIASES) if (pattern.test(b)) return label;
  return b.replace(/(^|\s)\p{L}/gu, (c) => c.toUpperCase());
}

// El orden importa: gana la primera regla que coincide.
const CATEGORY_RULES: [RegExp, Category | null][] = [
  [/\b(pelota|suplemento|proteina|botella|paleta|raqueta|bicicleta|guantes? de box)/, null],
  [/\bbotin/, 'Botines'],
  [/\b(ojota|sandalia|chancla|crocs)/, 'Otro calzado'],
  [/\b(zapatilla|zapas?\b|sneaker)/, 'Zapatillas'],
  [/\b(bota|borcego|zapato|mocasin|nautico|alpargata)s?\b/, 'Otro calzado'],
  [/\b(campera|chaleco|parka|rompeviento|piloto|jacket|anorak)/, 'Camperas'],
  [/\b(buzo|hoodie|canguro|sweater|sueter|sweatshirt|polar)/, 'Buzos'],
  [/\b(calza|legging)/, 'Calzas'],
  [/\b(short|bermuda|malla)/, 'Shorts'],
  [/\b(pantalon|jean|jogger|jogging|pant\b|trouser)/, 'Pantalones'],
  [/\b(remera|camiseta|musculosa|chomba|polo|tee\b|t-shirt|top\b|camisa)/, 'Remeras'],
  [/\b(gorra|gorro|media|mochila|bolso|rinonera|cinturon|billetera|guante|bufanda|visera|boxer|vincha)/, 'Accesorios'],
];

const FOOTWEAR_PATH = /calzado/;
const CLOTHING_PATH = /(indumentaria|ropa|prendas)/;

export function classify(name: string, categoryPath: string): Category | null {
  for (const text of [plain(name), plain(categoryPath)]) {
    for (const [pattern, category] of CATEGORY_RULES) if (pattern.test(text)) return category;
  }
  const path = plain(categoryPath);
  if (FOOTWEAR_PATH.test(path)) return 'Otro calzado';
  if (CLOTHING_PATH.test(path)) return 'Otra ropa';
  return null;
}

export function detectGender(...texts: string[]): Gender {
  for (const raw of texts) {
    const t = plain(raw);
    if (/\b(ninos?|ninas?|kids|junior|bebes?|infantil|youth)\b/.test(t)) return 'Niños';
    if (/\bunisex\b/.test(t)) return 'Unisex';
    const woman = /\b(mujer|dama|women|femenino)/.test(t);
    const man = /\b(hombre|caballero|men|masculino)\b/.test(t);
    if (woman !== man) return woman ? 'Mujer' : 'Hombre';
  }
  return 'Unisex';
}

type Sku = {
  images?: { imageUrl: string }[];
  sellers?: { commertialOffer?: { Price: number; ListPrice: number; AvailableQuantity: number } }[];
  [key: string]: unknown;
};

export type VtexProduct = {
  productId: string;
  productName: string;
  brand: string;
  categories?: string[];
  link: string;
  items?: Sku[];
  [key: string]: unknown;
};

export function discountOf(price: number, list: number): number {
  return list > 0 && price > 0 && price < list ? Math.round((1 - price / list) * 100) : 0;
}

function sizeOf(sku: Sku): string | null {
  const key = Object.keys(sku).find((k) => /^tall?es?\b/i.test(k));
  const value = key ? (sku[key] as string[] | undefined)?.[0] : undefined;
  if (!value) return null;
  const size = value.trim().toUpperCase().replace(',', '.').replace(/^0+(?=\d)/, '');
  return /^(U|(TALLE )?[UÚ]NICO|TU|OS)$/.test(size) ? 'ÚNICO' : size;
}

/** Devuelve null si el producto no es ropa, no tiene stock o no llega al descuento mínimo. */
export function toOffer(p: VtexProduct, store: Store): Offer | null {
  const category = classify(p.productName, p.categories?.[0] ?? '');
  if (!category) return null;

  const deals = (p.items ?? []).flatMap((sku) => {
    const o = sku.sellers?.[0]?.commertialOffer;
    if (!o || o.AvailableQuantity <= 0) return [];
    const discount = discountOf(o.Price, o.ListPrice);
    return discount >= MIN_DISCOUNT ? [{ sku, price: o.Price, list: o.ListPrice, discount }] : [];
  });
  if (deals.length === 0) return null;

  const best = deals.reduce((a, b) => (b.price < a.price ? b : a));
  const image = (best.sku.images ?? p.items?.[0]?.images)?.[0]?.imageUrl ?? '';
  const sizes = deals.map((d) => sizeOf(d.sku)).filter((s): s is string => s !== null);
  const spec = (p['Género'] ?? p['Genero']) as string[] | undefined;

  return {
    id: `${store.id}:${p.productId}`,
    store: store.name,
    brand: normalizeBrand(p.brand, p.productName),
    name: p.productName.replace(/\s+/g, ' ').trim(),
    category,
    gender: detectGender(spec?.join(' ') ?? '', p.productName, p.categories?.[0] ?? ''),
    url: p.link,
    image,
    price: best.price,
    listPrice: best.list,
    discount: best.discount,
    sizes: sortSizes([...new Set(sizes)]),
    lowest: false,
    inflated: false,
  };
}
