export const dayShort = (d: Date) => d.toLocaleDateString('en-AU', { weekday: 'short' });
export const dayLong = (d: Date) => d.toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short' });
export function timeParts(d: Date): { t: string; ap: string } {
  const s = d.toLocaleTimeString('en-AU', { hour: 'numeric', minute: '2-digit', hour12: true }).replace(/ /g, ' ').trim().toLowerCase();
  const m = s.match(/^(\d+:\d+)\s?(am|pm)$/);
  return m ? { t: m[1], ap: m[2] } : { t: s, ap: '' };
}
export const timeLabel = (d: Date) => { const p = timeParts(d); return `${p.t}${p.ap}`; };

// Chat invites are normal messages that start with a tag, e.g. "[invite:12] Trivia night · Tue 12 Dec 7:00pm"
export const INVITE_RE = /^\[invite:\d+\]\s*/;
export const isInvite = (body: string) => INVITE_RE.test(body);
export const inviteText = (body: string) => body.replace(INVITE_RE, '');

export function profileComplete(p: {
  photos: string[]; bio: string | null; job: string | null; looking_for: string | null;
  prompts: unknown[]; voice: string | null; video: string | null; interests: string[];
}) {
  let c = 0;
  if (p.photos.length >= 2) c++;
  if (p.bio) c++;
  if (p.job) c++;
  if (p.looking_for) c++;
  if (p.prompts.length) c++;
  if (p.voice) c++;
  if (p.video) c++;
  if (p.interests.length) c++;
  return Math.round((c / 8) * 100);
}
