// Job programmato (ogni 15 minuti): manda un promemoria a chi è nella sua fascia oraria,
// non ha ancora raggiunto l'obiettivo e non beve (né riceve un promemoria) da abbastanza tempo.
import { handleSchedule } from '@vercel/schedules';
import * as webpush from 'web-push';
import { listRecs, readRec, writeRec, deleteRec } from './_store.js';

const SLACK = 8 * 60000; // le esecuzioni hanno fino a 15 minuti di scarto: anticipa un po'
const mins = s => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };

function localNow(tz, now) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(now).map(x => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, minute: +p.hour * 60 + +p.minute };
}

export function decide(rec, now = Date.now()) {
  if (!rec || !rec.rem || !rec.rem.on) return null;
  const { day, minute } = localNow(rec.tz || 'Europe/Rome', new Date(now));
  const from = mins(rec.rem.from), to = mins(rec.rem.to);
  if (minute < from || minute > to) return null;
  const today = rec.day === day;
  const total = today ? rec.total : 0;
  if (total >= rec.goal) return null;
  const windowStart = now - (minute - from) * 60000;
  const lastDrink = today ? rec.last : 0;
  const ref = Math.max(lastDrink, rec.notified || 0);
  const due = ref < windowStart || now - ref >= rec.rem.every * 60000 - SLACK;
  if (!due) return null;
  const left = rec.goal - total;
  return {
    title: 'È ora di bere! 🐫',
    body: total > 0
      ? `Mancano ${left.toLocaleString('it-IT')} ml al tuo obiettivo. Il cammello aspetta!`
      : `Oggi non hai ancora segnato acqua. Obiettivo: ${rec.goal.toLocaleString('it-IT')} ml.`
  };
}

export const POST = handleSchedule(async (meta) => {
  const { VAPID_PUBLIC_KEY: pub, VAPID_PRIVATE_KEY: priv, VAPID_SUBJECT: subject } = process.env;
  if (!pub || !priv) { console.error('VAPID keys missing'); return; }
  if (Date.now() - meta.scheduledAt.getTime() > 20 * 60000) return; // esecuzione arretrata dopo un disservizio
  webpush.setVapidDetails(subject || 'mailto:noreply@gobba-piena.app', pub, priv);
  const paths = await listRecs();
  let sent = 0, removed = 0;
  for (const path of paths) {
    const rec = await readRec(path).catch(() => null);
    const msg = decide(rec);
    if (!msg) continue;
    try {
      await webpush.sendNotification(rec.subscription, JSON.stringify(msg), { TTL: 1800, urgency: 'normal' });
      rec.notified = Date.now();
      await writeRec(path, rec);
      sent++;
    } catch (e) {
      if (e.statusCode === 404 || e.statusCode === 410) { await deleteRec(path).catch(() => {}); removed++; }
      else console.error('push failed', e.statusCode || e.message);
    }
  }
  console.log(`remind ${meta.executionId}: ${paths.length} iscrizioni, ${sent} inviati, ${removed} rimossi`);
});
