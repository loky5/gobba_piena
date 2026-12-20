// Iscrizione ai promemoria push: GET dà la chiave pubblica VAPID, POST salva/aggiorna/cancella.
import { keyFor, readRec, writeRec, deleteRec } from './_store.js';

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

export function GET() {
  const key = process.env.VAPID_PUBLIC_KEY;
  return key ? json({ key }) : json({ error: 'push non configurato' }, 503);
}

function validSub(s) {
  if (!s || typeof s !== 'object' || typeof s.endpoint !== 'string' || !s.keys) return false;
  let u; try { u = new URL(s.endpoint); } catch { return false; }
  return u.protocol === 'https:' && s.endpoint.length < 1000 && typeof s.keys.p256dh === 'string' && typeof s.keys.auth === 'string' && s.keys.p256dh.length < 200 && s.keys.auth.length < 100;
}

export async function POST(request) {
  const text = await request.text();
  if (text.length > 4000) return json({ error: 'troppo grande' }, 413);
  let b; try { b = JSON.parse(text); } catch { return json({ error: 'JSON non valido' }, 400); }
  if (!validSub(b.subscription)) return json({ error: 'iscrizione non valida' }, 400);
  const path = keyFor(b.subscription.endpoint);

  if (b.action === 'unsubscribe') { await deleteRec(path).catch(() => {}); return json({ ok: true }); }

  const r = b.rem || {};
  const tz = typeof b.tz === 'string' && b.tz.length < 60 ? b.tz : 'Europe/Rome';
  try { new Intl.DateTimeFormat('it-IT', { timeZone: tz }); } catch { return json({ error: 'fuso orario non valido' }, 400); }
  const prev = (await readRec(path).catch(() => null)) || {};
  const rec = {
    subscription: { endpoint: b.subscription.endpoint, keys: { p256dh: b.subscription.keys.p256dh, auth: b.subscription.keys.auth } },
    rem: {
      on: !!r.on,
      every: [30, 60, 90, 120].includes(+r.every) ? +r.every : 60,
      from: HHMM.test(r.from) ? r.from : '08:00',
      to: HHMM.test(r.to) ? r.to : '22:00'
    },
    tz,
    day: DAY.test(b.day) ? b.day : null,
    total: Math.max(0, Math.min(50000, +b.total || 0)),
    goal: Math.max(250, Math.min(8000, +b.goal || 2000)),
    last: Math.max(0, +b.last || 0),
    notified: prev.notified || 0,
    updated: Date.now()
  };
  await writeRec(path, rec);
  return json({ ok: true });
}
