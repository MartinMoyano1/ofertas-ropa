import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toOffer, normalizeBrand, classify } from '../lib/normalize.ts';
import { badges } from '../lib/history.ts';
import { filterOffers, sortSizes } from '../lib/filter.ts';
import { merge } from '../lib/merge.ts';
import type { Offer, Store } from '../lib/types.ts';

const store: Store = { id: 'grid', name: 'Grid', url: 'https://www.grid.com.ar' };

function sku(size: string, price: number, list: number, stock = 5) {
  return {
    Talle: [size],
    images: [{ imageUrl: 'https://img/1.jpg' }],
    sellers: [{ commertialOffer: { Price: price, ListPrice: list, AvailableQuantity: stock } }],
  };
}

function product(extra: Record<string, unknown> = {}) {
  return {
    productId: '10',
    productName: 'ZAPATILLAS ADIDAS ORIGINALS SAMBA MUJER',
    brand: 'Adidas Originals',
    categories: ['/Calzado/Zapatillas/', '/Calzado/'],
    link: 'https://www.grid.com.ar/samba/p',
    'Género': ['Mujer'],
    items: [sku('37', 60000, 100000), sku('38', 60000, 100000)],
    ...extra,
  };
}

test('convierte un producto con descuento en una oferta', () => {
  const o = toOffer(product(), store)!;
  assert.equal(o.id, 'grid:10');
  assert.equal(o.brand, 'Adidas');
  assert.equal(o.category, 'Zapatillas');
  assert.equal(o.gender, 'Mujer');
  assert.equal(o.discount, 40);
  assert.equal(o.price, 60000);
  assert.deepEqual(o.sizes, ['37', '38']);
});

test('solo muestra talles con stock y con al menos 30% de descuento', () => {
  const o = toOffer(
    product({ items: [sku('36', 50000, 100000, 0), sku('37', 90000, 100000), sku('38', 70000, 100000)] }),
    store,
  )!;
  assert.deepEqual(o.sizes, ['38']);
  assert.equal(o.discount, 30);
});

test('descarta lo que no llega al 30%, no tiene stock o no es ropa', () => {
  assert.equal(toOffer(product({ items: [sku('37', 71000, 100000)] }), store), null);
  assert.equal(toOffer(product({ items: [sku('37', 10000, 100000, 0)] }), store), null);
  assert.equal(
    toOffer(product({ productName: 'Proteina Whey 1kg', categories: ['/Suplementos/'] }), store),
    null,
  );
});

test('unifica nombres de marcas', () => {
  assert.equal(normalizeBrand('ADIDAS', 'Remera'), 'Adidas');
  assert.equal(normalizeBrand('Nike Sportswear', 'Remera Nike'), 'Nike');
  assert.equal(normalizeBrand('Nike', 'Zapatillas Jordan Max'), 'Jordan');
  assert.equal(normalizeBrand('Levis', 'Jean 501'), "Levi's");
  assert.equal(normalizeBrand('UNDER ARMOUR', 'x'), 'Under Armour');
  assert.equal(normalizeBrand('Nba', 'x'), 'NBA');
  assert.equal(normalizeBrand('dc', 'x'), 'DC');
});

test('unifica talles escritos distinto', () => {
  const o = toOffer(product({ items: [sku('08', 50, 100), sku('8', 50, 100), sku('Talle Unico', 50, 100)] }), store)!;
  assert.deepEqual(o.sizes, ['8', 'ÚNICO']);
});

test('clasifica el tipo de prenda', () => {
  assert.equal(classify('Botines Con Tapones Umbro', '/NIÑOS/CALZADOS/BOTINES CON TAPONES/'), 'Botines');
  assert.equal(classify('BUZO HURLEY', '/Indumentaria/Buzos/'), 'Buzos');
  assert.equal(classify('PANTALóN JORDAN', '/Indumentaria/Pantalones/'), 'Pantalones');
  assert.equal(classify("501 Original Jean", '/SALE/Hombre/Jeans/'), 'Pantalones');
  assert.equal(classify('Campera NBA', '/Indumentaria/Camperas/'), 'Camperas');
  assert.equal(classify('Short Remera Dry', '/Indumentaria/'), 'Shorts');
  assert.equal(classify('Gorra New Era', '/Accesorios/'), 'Accesorios');
  assert.equal(classify('Pelota de fútbol', '/Accesorios/Pelotas/'), null);
});

test('marca mínimo histórico solo con una semana de datos y una baja real', () => {
  const week = Array.from({ length: 7 }, (_, i) => ({ date: `2026-12-0${i + 1}`, price: 80, list: 100 }));
  assert.equal(badges(week, { price: 60, list: 100 }).lowest, true);
  assert.equal(badges(week, { price: 80, list: 100 }).lowest, false);
  assert.equal(badges(week.slice(0, 3), { price: 60, list: 100 }).lowest, false);
});

test('detecta cuando inflan el precio de lista', () => {
  const before = [{ date: '2026-12-01', price: 100, list: 100 }];
  assert.equal(badges(before, { price: 100, list: 160 }).inflated, true);
  assert.equal(badges(before, { price: 70, list: 105 }).inflated, false);
  assert.equal(badges([], { price: 70, list: 160 }).inflated, false);
});

const base: Offer = {
  id: 'a', store: 'Grid', brand: 'Adidas', name: 'Zapatillas Samba', category: 'Zapatillas',
  gender: 'Mujer', url: 'u', image: 'i', price: 60, listPrice: 100, discount: 40,
  sizes: ['37', '38'], lowest: false, inflated: false,
};

test('filtra por talle, tipo, marca, género y texto', () => {
  const list: Offer[] = [
    base,
    { ...base, id: 'b', brand: 'Puma', category: 'Remeras', sizes: ['M'], gender: 'Hombre', name: 'Remera', discount: 60, price: 20 },
    { ...base, id: 'c', gender: 'Unisex', sizes: ['40'], discount: 35 },
  ];
  const ids = (q: Parameters<typeof filterOffers>[1]) => filterOffers(list, q).map((o) => o.id);
  assert.deepEqual(ids({}), ['b', 'a', 'c']);
  assert.deepEqual(ids({ size: '38' }), ['a']);
  assert.deepEqual(ids({ group: 'ropa' }), ['b']);
  assert.deepEqual(ids({ group: 'calzado' }), ['a', 'c']);
  assert.deepEqual(ids({ category: 'Remeras' }), ['b']);
  assert.deepEqual(ids({ brand: 'Adidas' }), ['a', 'c']);
  assert.deepEqual(ids({ gender: 'Mujer' }), ['a', 'c']);
  assert.deepEqual(ids({ text: 'samba' }), ['a', 'c']);
  assert.deepEqual(ids({ min: 50 }), ['b']);
  assert.deepEqual(ids({ sort: 'precio' })[0], 'b');
});

test('ordena talles: letras de chico a grande y números en orden', () => {
  assert.deepEqual(sortSizes(['XL', 'S', '40', 'M', '38.5', 'XS']), ['XS', 'S', 'M', 'XL', '38.5', '40']);
});

test('al guardar: acumula historial, apaga lo que ya no está y respeta tiendas caídas', () => {
  const offer = (id: string, store: string, price: number): Offer => ({ ...base, id, store, price });
  const day1 = merge({}, [offer('a', 'Grid', 60), offer('b', 'Grid', 60), offer('c', 'Fila', 60)], ['Grid', 'Fila'], '2026-12-01');
  // Día 2: Grid ya no tiene "b" y Fila falló.
  const day2 = merge(day1, [offer('a', 'Grid', 50)], ['Grid'], '2026-12-02');
  assert.equal(day2.a.history.length, 2);
  assert.equal(day2.a.active, true);
  assert.equal(day2.b.active, false);
  assert.equal(day2.c.active, true);
  // Correr dos veces el mismo día no duplica el historial.
  const again = merge(day2, [offer('a', 'Grid', 45)], ['Grid'], '2026-12-02');
  assert.equal(again.a.history.length, 2);
  assert.equal(again.a.history[1].price, 45);
  // Lo que lleva meses sin aparecer se borra.
  assert.equal(merge(day2, [], ['Grid'], '2027-06-01').b, undefined);
});
