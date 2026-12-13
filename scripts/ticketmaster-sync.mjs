// Copies upcoming Ticketmaster events near Melbourne into Highkey's events table.
// Runs on GitHub Actions ("Get Ticketmaster events"), once a day.
// Needs repository secrets TICKETMASTER_API_KEY and SUPABASE_SECRET_KEY (the sb_secret_... key).
// Never put either key in this file.

const SUPABASE_URL = 'https://ejndexshjtebvuqfjwjv.supabase.co';
const TM_KEY = process.env.TICKETMASTER_API_KEY;
const SB_KEY = process.env.SUPABASE_SECRET_KEY;
if (!TM_KEY || !SB_KEY) { console.error('Missing TICKETMASTER_API_KEY or SUPABASE_SECRET_KEY secret.'); process.exit(1); }

const CENTRE = '-37.8136,144.9631'; // Melbourne CBD
const RADIUS_KM = 50;
const DAYS = 14;

const iso = (d) => d.toISOString().replace(/\.\d{3}Z$/, 'Z');
const start = new Date();
const end = new Date(Date.now() + DAYS * 86400_000);

function category(ev) {
  const c = ev.classifications?.[0] ?? {};
  const seg = c.segment?.name ?? '';
  const genre = c.genre?.name ?? '';
  if (/comedy/i.test(genre)) return 'Comedy';
  if (/australian football|afl/i.test(genre)) return 'Footy';
  if (/festival/i.test(ev.name ?? '') || /festival/i.test(genre)) return 'Festival';
  if (seg === 'Music') return 'Music';
  if (seg === 'Sports') return 'Sport';
  if (seg === 'Arts & Theatre') return 'Arts';
  return 'Social';
}

function price(ev) {
  const p = ev.priceRanges?.[0];
  if (p && typeof p.min === 'number') return p.min === 0 ? 'Free' : `From $${Math.round(p.min)}`;
  return 'Tickets';
}

async function fetchPage(page) {
  const q = new URLSearchParams({
    apikey: TM_KEY, countryCode: 'AU', latlong: CENTRE, radius: String(RADIUS_KM), unit: 'km',
    startDateTime: iso(start), endDateTime: iso(end), sort: 'date,asc', size: '100', page: String(page), locale: '*',
  });
  const r = await fetch(`https://app.ticketmaster.com/discovery/v2/events.json?${q}`);
  if (!r.ok) throw new Error(`Ticketmaster said ${r.status}: ${(await r.text()).slice(0, 200)}`);
  return r.json();
}

const rows = [];
const seen = new Set();
for (let page = 0; page < 5; page++) {
  const data = await fetchPage(page);
  for (const ev of data._embedded?.events ?? []) {
    const when = ev.dates?.start?.dateTime;
    if (!when || ev.dates?.status?.code === 'cancelled') continue;
    const v = ev._embedded?.venues?.[0] ?? {};
    const key = `${ev.name}|${when}|${v.name}`;
    if (seen.has(key)) continue; // Ticketmaster often lists the same show more than once
    seen.add(key);
    rows.push({
      source: 'ticketmaster', external_id: ev.id, title: ev.name.slice(0, 80), category: category(ev),
      venue: v.name ?? null, suburb: v.city?.name ?? null,
      lat: v.location ? Number(v.location.latitude) : null, lng: v.location ? Number(v.location.longitude) : null,
      starts_at: when, price: price(ev), url: ev.url ?? null,
    });
  }
  const pages = data.page?.totalPages ?? 1;
  if (page + 1 >= pages) break;
  await new Promise((r) => setTimeout(r, 300)); // be gentle with the free limit
}

console.log(`Found ${rows.length} Ticketmaster events.`);
if (!rows.length) process.exit(0);

const r = await fetch(`${SUPABASE_URL}/rest/v1/events?on_conflict=source,external_id`, {
  method: 'POST',
  headers: { apikey: SB_KEY, 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' },
  body: JSON.stringify(rows),
});
if (!r.ok) { console.error(`Supabase said ${r.status}: ${await r.text()}`); process.exit(1); }
console.log('Saved to Highkey.');
