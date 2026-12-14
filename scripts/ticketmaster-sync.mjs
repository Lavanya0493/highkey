// Copies upcoming events near Melbourne from Ticketmaster and Ticket Fairy into Highkey's events table.
// Runs on GitHub Actions ("Get Ticketmaster events"), once a day.
// Needs repository secret SUPABASE_SECRET_KEY (the sb_secret_... key). TICKETMASTER_API_KEY is optional:
// without it, only Ticket Fairy events are copied (Ticket Fairy needs no key).
// Never put either key in this file.

const SUPABASE_URL = 'https://ejndexshjtebvuqfjwjv.supabase.co';
const TM_KEY = process.env.TICKETMASTER_API_KEY;
const SB_KEY = process.env.SUPABASE_SECRET_KEY;
if (!SB_KEY) { console.error('Missing SUPABASE_SECRET_KEY secret.'); process.exit(1); }
if (!TM_KEY) console.warn('No TICKETMASTER_API_KEY yet, so skipping Ticketmaster and using Ticket Fairy only.');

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
for (let page = 0; TM_KEY && page < 5; page++) {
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


// ---------- Ticket Fairy (free, no key or approval needed) ----------
// https://www.ticketfairy.com/developers — public event listing, 120 requests a minute.
async function ticketFairy(params) {
  const q = new URLSearchParams({ section_type: 'upcoming', sort: 'start_date', order: 'asc', size: '200', ...params });
  const r = await fetch(`https://www.ticketfairy.com/api/v1/events/listing?${q}`, { headers: { Accept: 'application/json' } });
  if (!r.ok) throw new Error(`Ticket Fairy said ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const j = await r.json();
  // Find the list of events wherever it sits in the answer (top level, or inside data/events/items/results)
  const findList = (x, depth = 0) => {
    if (Array.isArray(x)) return x;
    if (!x || typeof x !== 'object' || depth > 3) return null;
    for (const k of ['events', 'data', 'items', 'results', 'listing', 'records']) { const l = findList(x[k], depth + 1); if (l) return l; }
    for (const v of Object.values(x)) if (Array.isArray(v) && v.length && typeof v[0] === 'object') return v;
    return null;
  };
  const list = findList(j) ?? [];
  if (!list.length) console.warn(`Ticket Fairy answer had no events list: ${JSON.stringify(j).slice(0, 600)}`);
  else if (!globalThis.__tfShown) { globalThis.__tfShown = 1; console.log(`Ticket Fairy event fields: ${Object.keys(list[0]).join(', ')}`); }
  return list.filter((ev) => ev && ev.url && (ev.displayName || ev.name) && ev.startDate);
}
// Local date and time of an event in its own timezone
function localParts(when, tz) {
  const d = new Date(when);
  if (isNaN(d)) return { day: null, time: null };
  const f = (o) => new Intl.DateTimeFormat('en-CA', { timeZone: tz || 'Australia/Melbourne', ...o }).format(d);
  const day = f({ year: 'numeric', month: '2-digit', day: '2-digit' });
  const time = f({ hour: 'numeric', minute: '2-digit', hour12: true }).replace(/\s*([ap])\.?m\.?/i, ' $1m').toLowerCase();
  return { day, time };
}
function tfPrice(ev) {
  const a = Number(ev.startingPrice?.amount);
  if (!Number.isFinite(a)) return null;
  return a === 0 ? 'Free' : `From $${Math.round(a)}`;
}

const tmCount = rows.length;
try {
  const all = await ticketFairy({ country: 'AU' });
  console.log(`Ticket Fairy has ${all.length} upcoming Australian events.`);
  const VIC = /melbourne|victoria|vic\b|geelong|ballarat|bendigo|st kilda|fitzroy|collingwood|richmond|brunswick|carlton|footscray|southbank|docklands|prahran|northcote/i;
  const vic = all.filter((ev) => VIC.test(`${ev.venue?.city ?? ''} ${ev.venue?.state ?? ''} ${ev.venue?.name ?? ''} ${ev.timezone ?? ''}`));
  for (const ev of vic) {
    const name = (ev.displayName || ev.name).trim();
    const v = ev.venue ?? {};
    const city = v.city ?? null;
    const when = new Date(ev.startDate);
    if (isNaN(when) || when < start || when > end) continue;
    const key = `${name}|${when.toISOString()}|${v.name}`;
    if (seen.has(key)) continue;
    seen.add(key);
    rows.push({
      source: 'ticketfairy', external_id: String(ev.id ?? ev.slug ?? ev.url).slice(0, 200), title: name.slice(0, 80),
      category: /comedy/i.test(name) ? 'Comedy' : /festival/i.test(name) ? 'Festival' : /live|music|gig|band|dj|concert|tour/i.test(name) ? 'Music' : 'Social',
      venue: v.name ?? null, suburb: city, lat: null, lng: null,
      starts_at: when.toISOString(), price: tfPrice(ev) ?? 'Tickets', url: ev.url,
    });
  }
} catch (e) { console.warn(`Ticket Fairy: ${e.message}`); }

console.log(`Found ${tmCount} Ticketmaster events and ${rows.length - tmCount} Ticket Fairy events.`);
if (!rows.length) process.exit(0);

const r = await fetch(`${SUPABASE_URL}/rest/v1/events?on_conflict=source,external_id`, {
  method: 'POST',
  headers: { apikey: SB_KEY, 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' },
  body: JSON.stringify(rows),
});
if (!r.ok) { console.error(`Supabase said ${r.status}: ${await r.text()}`); process.exit(1); }
console.log('Saved to Highkey.');
