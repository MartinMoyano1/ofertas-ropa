import Link from 'next/link';
import { filterOffers, isFootwear, sortSizes, type Query } from '../lib/filter.ts';
import { loadSnapshot } from '../lib/storage.ts';
import { CATEGORIES, type Offer, type Snapshot } from '../lib/types.ts';
import { Filters } from './Filters.tsx';

export const dynamic = 'force-dynamic';

const PAGE = 48;
const CACHE_MS = 10 * 60_000;
let cache: { at: number; data: Promise<Snapshot> } | undefined;

function snapshot() {
  if (!cache || Date.now() - cache.at > CACHE_MS) {
    const data = loadSnapshot();
    // No se guarda un error ni una lista vacía: la próxima visita vuelve a consultar.
    data.then((d) => d.offers.length || (cache = undefined), () => (cache = undefined));
    cache = { at: Date.now(), data };
  }
  return cache.data;
}

const money = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 });

type Params = Record<string, string>;

function href(params: Params, changes: Params) {
  const next = new URLSearchParams({ ...params, ...changes });
  for (const [k, v] of [...next]) if (!v) next.delete(k);
  return `/?${next}`;
}

/** Los talles que realmente hay en oferta, según los demás filtros. */
function availableSizes(offers: Offer[], footwear: boolean) {
  const count = new Map<string, number>();
  for (const o of offers) {
    if (isFootwear(o) !== footwear) continue;
    for (const s of o.sizes) count.set(s, (count.get(s) ?? 0) + 1);
  }
  const common = (s: string) =>
    footwear ? /^(3[4-9]|4[0-7])(\.5)?$/.test(s) : /^(XS|S|M|L|XL|XXL|3XL)$/.test(s);
  const all = sortSizes([...count.keys()]);
  return { main: all.filter(common), rest: all.filter((s) => !common(s) && count.get(s)! >= 5) };
}

function SizeRow({ title, group, sizes, params }: {
  title: string;
  group: string;
  sizes: { main: string[]; rest: string[] };
  params: Params;
}) {
  if (!sizes.main.length && !sizes.rest.length) return null;
  const chip = (s: string) => {
    const on = params.talle === s && params.grupo === group;
    return (
      <Link
        key={s}
        className="talle"
        aria-current={on ? 'true' : undefined}
        href={href(params, { talle: on ? '' : s, grupo: on ? '' : group, ver: '' })}
        scroll={false}
      >
        {s}
      </Link>
    );
  };
  return (
    <div className="fila-talles">
      <h2>{title}</h2>
      <div className="talles">
        {sizes.main.map(chip)}
        {sizes.rest.length > 0 && (
          <details open={params.grupo === group && sizes.rest.includes(params.talle)}>
            <summary>Otros talles</summary>
            <div className="talles">{sizes.rest.map(chip)}</div>
          </details>
        )}
      </div>
    </div>
  );
}

function Card({ o }: { o: Offer }) {
  // Las tiendas VTEX redimensionan la foto si el tamaño va en la dirección.
  const image = o.image.replace(/(\/arquivos\/ids\/\d+)\//, '$1-500-500/');
  return (
    <li className="oferta">
      <a href={o.url} target="_blank" rel="noopener noreferrer nofollow">
        <div className="foto">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={image} alt="" loading="lazy" />
          <span className="etiqueta">-{o.discount}%</span>
        </div>
        <p className="precio">
          <strong>{money.format(o.price)}</strong>
          <s>{money.format(o.listPrice)}</s>
        </p>
        <h3>{o.name.toLocaleLowerCase('es-AR')}</h3>
        <p className="detalle">
          {o.brand} en {o.store}
        </p>
        {o.sizes.length > 0 && (
          <p className="detalle">
            Talles: {o.sizes.slice(0, 8).join(', ')}
            {o.sizes.length > 8 && ' y más'}
          </p>
        )}
        {o.lowest && <p className="aviso bueno">Nunca estuvo tan barato</p>}
        {o.inflated && <p className="aviso malo">Ojo: subieron el precio de lista hace poco</p>}
      </a>
    </li>
  );
}

export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string | string[]>> }) {
  const raw = await searchParams;
  const params: Params = Object.fromEntries(
    Object.entries(raw).flatMap(([k, v]) => (typeof v === 'string' && v ? [[k, v]] : [])),
  );
  const { offers, updatedAt } = await snapshot();

  const query: Query = {
    size: params.talle, group: params.grupo, category: params.tipo, brand: params.marca,
    gender: params.genero, store: params.tienda, text: params.q,
    min: Number(params.min) || undefined, sort: params.orden,
  };
  const results = filterOffers(offers, query);
  const shown = Math.max(PAGE, Number(params.ver) || PAGE);
  const forSizes = filterOffers(offers, { ...query, size: undefined, group: undefined });

  const brandCount = new Map<string, number>();
  for (const o of offers) brandCount.set(o.brand, (brandCount.get(o.brand) ?? 0) + 1);
  const brands = [...brandCount].filter(([, n]) => n >= 3).map(([b]) => b).sort((a, b) => a.localeCompare(b));
  const stores = [...new Set(offers.map((o) => o.store))].sort();

  const select = (name: string, label: string, options: (string | [string, string])[]) => (
    <label>
      <span>{label}</span>
      <select name={name} defaultValue={params[name] ?? ''}>
        {options.map((o) => {
          const [value, text] = typeof o === 'string' ? [o, o] : o;
          return <option key={value} value={value}>{text}</option>;
        })}
      </select>
    </label>
  );

  return (
    <>
      <header className="cartel">
        <div className="ancho">
          <h1>Rebajas en tu talle</h1>
          <p>
            Ropa y zapatillas de marca con 30% de descuento o más.
            {updatedAt && (
              <> Actualizado el {new Date(updatedAt).toLocaleString('es-AR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'America/Argentina/Buenos_Aires' })}.</>
            )}
          </p>
        </div>
      </header>

      <main className="ancho">
        {offers.length === 0 ? (
          <p className="vacio">Estamos cargando las ofertas. Volvé a entrar en unos minutos.</p>
        ) : (
          <>
            <section aria-label="Talle">
              <SizeRow title="Tu talle de calzado" group="calzado" sizes={availableSizes(forSizes, true)} params={params} />
              <SizeRow title="Tu talle de ropa" group="ropa" sizes={availableSizes(forSizes, false)} params={params} />
            </section>

            {/* La clave reinicia los campos cuando cambian los filtros desde un link. */}
            <Filters current={new URLSearchParams({ ...params, ver: '' }).toString().replace(/&?ver=$/, '')} key={JSON.stringify(params)}>
              {params.talle && <input type="hidden" name="talle" value={params.talle} />}
              {params.grupo && <input type="hidden" name="grupo" value={params.grupo} />}
              <label className="buscar">
                <span>Buscar</span>
                <input type="search" name="q" defaultValue={params.q} placeholder="samba, campera…" />
              </label>
              {select('tipo', 'Tipo de prenda', [['', 'Todo'], ...CATEGORIES])}
              {select('marca', 'Marca', [['', 'Todas'], ...brands])}
              {select('genero', 'Para', [['', 'Todos'], 'Hombre', 'Mujer', 'Niños'])}
              {select('tienda', 'Tienda', [['', 'Todas'], ...stores])}
              {select('min', 'Descuento', [['', '30% o más'], ['40', '40% o más'], ['50', '50% o más'], ['60', '60% o más']])}
              {select('orden', 'Ordenar', [['', 'Mayor descuento'], ['precio', 'Menor precio']])}
              <button type="submit">Buscar</button>
            </Filters>

            <p className="cuenta" role="status">
              {results.length.toLocaleString('es-AR')} {results.length === 1 ? 'oferta' : 'ofertas'}
              {Object.keys(params).length > 0 && <Link href="/?">Quitar filtros</Link>}
            </p>

            {results.length === 0 ? (
              <p className="vacio">No hay nada con esos filtros hoy. Probá con otro talle o quitá la marca.</p>
            ) : (
              <ul className="grilla">
                {results.slice(0, shown).map((o) => <Card key={o.id} o={o} />)}
              </ul>
            )}

            {results.length > shown && (
              <Link className="mas" href={href(params, { ver: String(shown + PAGE) })} scroll={false}>
                Ver más ofertas
              </Link>
            )}
          </>
        )}
      </main>

      <footer className="ancho">
        Sitio independiente, sin relación con las marcas ni las tiendas. Los precios y el stock pueden haber cambiado: confirmalos en la tienda.
      </footer>
    </>
  );
}
