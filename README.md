# Rebajas en tu talle

**En vivo:** https://ofertas-ropa.vercel.app

Bot que junta todos los días la ropa y las zapatillas con 30% de descuento o más en tiendas de Argentina, y una web para filtrarlas por talle, tipo de prenda, marca, género y tienda.

## Usarlo en tu PC

Necesitás Node 22.18 o más nuevo.

```bash
npm install
npm run bot     # busca las ofertas (tarda unos minutos)
npm run dev     # abre la web en http://localhost:3000
```

## Publicarlo

Las tres cuentas tienen plan gratis.

1. **Supabase** (guarda los datos): creá un proyecto, abrí *SQL Editor*, pegá `supabase/schema.sql` y ejecutalo.
2. **GitHub** (corre el bot todos los días a las 7): subí este proyecto a un repositorio. En *Settings > Secrets and variables > Actions* cargá `SUPABASE_URL` y `SUPABASE_SERVICE_KEY`. En *Actions > Buscar ofertas > Run workflow* hacé la primera corrida.
3. **Vercel** (publica la web): importá el repositorio y cargá las variables `SUPABASE_URL` y `SUPABASE_ANON_KEY`.

## Tiendas

Grid, Sportline, Sportotal, Under Armour, Fila, Champion y Levi's. Las tres primeras son multimarca (Adidas, Nike, Jordan, Puma, Reebok, Topper y más).

Para sumar otra tienda que use VTEX, agregá una línea en `bot/stores.ts`. Para saber si usa VTEX, abrí `https://LA-TIENDA/api/catalog_system/pub/products/search`: si devuelve datos, sirve.

## Etiquetas

- **Nunca estuvo tan barato**: precio más bajo desde que se sigue el producto. Aparece después de una semana de datos.
- **Subieron el precio de lista**: el precio "de antes" creció más de 15% en el último mes, así que el descuento es sospechoso.

El historial solo se registra los días en que el producto tiene 30% o más de descuento.

## Pruebas

```bash
npm test
```
