// Sin claves de Supabase todo se guarda en data/db.json. Con claves, en Supabase.
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';
import type { Rows } from './merge.ts';
import type { Offer, Snapshot } from './types.ts';

const FILE = path.join(process.cwd(), 'data', 'db.json');
const PAGE = 1000;

type LocalDb = { updatedAt: string; rows: Rows };

async function readLocal(): Promise<LocalDb> {
  try {
    return JSON.parse(await readFile(FILE, 'utf8'));
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return { updatedAt: '', rows: {} };
    throw e;
  }
}

function supabase(key: string | undefined) {
  const url = process.env.SUPABASE_URL;
  return url && key ? createClient(url, key, { auth: { persistSession: false } }) : null;
}

/** Para el bot: todo lo guardado, incluido el historial. */
export async function loadRows(): Promise<Rows> {
  const db = supabase(process.env.SUPABASE_SERVICE_KEY);
  if (!db) return (await readLocal()).rows;

  const rows: Rows = {};
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await db
      .from('offers').select('id, data, history, active').order('id').range(from, from + PAGE - 1);
    if (error) throw new Error(`Supabase: ${error.message}`);
    for (const r of data) rows[r.id] = { offer: r.data, history: r.history, active: r.active };
    if (data.length < PAGE) return rows;
  }
}

export async function saveRows(rows: Rows, updatedAt: string): Promise<void> {
  const db = supabase(process.env.SUPABASE_SERVICE_KEY);
  if (!db) {
    await mkdir(path.dirname(FILE), { recursive: true });
    // Se escribe aparte y se renombra para que la web nunca lea un archivo a medias.
    await writeFile(`${FILE}.tmp`, JSON.stringify({ updatedAt, rows }));
    await rename(`${FILE}.tmp`, FILE);
    return;
  }

  const records = Object.entries(rows).map(([id, r]) => ({
    id, data: r.offer, history: r.history, active: r.active, updated_at: updatedAt,
  }));
  for (let i = 0; i < records.length; i += 500) {
    const { error } = await db.from('offers').upsert(records.slice(i, i + 500));
    if (error) throw new Error(`Supabase: ${error.message}`);
  }
  // Lo que no se volvió a escribir ya fue olvidado.
  const { error } = await db.from('offers').delete().lt('updated_at', updatedAt);
  if (error) throw new Error(`Supabase: ${error.message}`);
}

/** Para la web: solo las ofertas vigentes. */
export async function loadSnapshot(): Promise<Snapshot> {
  const db = supabase(process.env.SUPABASE_ANON_KEY ?? process.env.SUPABASE_SERVICE_KEY);
  if (!db) {
    const { updatedAt, rows } = await readLocal();
    return { updatedAt, offers: Object.values(rows).filter((r) => r.active).map((r) => r.offer) };
  }

  const offers: Offer[] = [];
  let updatedAt = '';
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await db
      .from('offers').select('data, updated_at').eq('active', true).order('id').range(from, from + PAGE - 1);
    if (error) throw new Error(`Supabase: ${error.message}`);
    for (const r of data) {
      offers.push(r.data);
      if (r.updated_at > updatedAt) updatedAt = r.updated_at;
    }
    if (data.length < PAGE) return { updatedAt, offers };
  }
}
