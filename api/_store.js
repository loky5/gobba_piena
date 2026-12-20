import { put, get, del, list } from '@vercel/blob';
import { createHash } from 'node:crypto';

const PREFIX = 'subs/';
export const keyFor = endpoint => PREFIX + createHash('sha256').update(endpoint).digest('hex').slice(0, 40) + '.json';

export async function readRec(pathname) {
  const r = await get(pathname, { access: 'private', useCache: false });
  if (!r || r.statusCode !== 200) return null;
  try { return await new Response(r.stream).json(); } catch { return null; }
}
export const writeRec = (pathname, rec) =>
  put(pathname, JSON.stringify(rec), { access: 'private', allowOverwrite: true, addRandomSuffix: false, contentType: 'application/json' });
export const deleteRec = pathname => del(pathname);
export async function listRecs() {
  const out = []; let cursor;
  do {
    const r = await list({ prefix: PREFIX, cursor, limit: 1000 });
    out.push(...r.blobs.map(b => b.pathname));
    cursor = r.hasMore ? r.cursor : undefined;
  } while (cursor);
  return out;
}
