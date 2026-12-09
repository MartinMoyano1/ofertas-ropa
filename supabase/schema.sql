-- Pegar en Supabase > SQL Editor y ejecutar una sola vez.
create table public.offers (
  id         text primary key,
  data       jsonb       not null,
  history    jsonb       not null default '[]',
  active     boolean     not null default true,
  updated_at timestamptz not null
);

create index offers_active_idx on public.offers (id) where active;

-- Cualquiera puede leer las ofertas; solo el bot (clave service_role) puede escribir.
alter table public.offers enable row level security;

create policy "lectura publica" on public.offers
  for select to anon using (active);

grant select on public.offers to anon;
grant select, insert, update, delete on public.offers to service_role;
