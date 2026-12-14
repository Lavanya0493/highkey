import type { Session } from '@supabase/supabase-js';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { initPurchases, logoutPurchases } from './purchases';
import { supabase, normaliseProfile, type EventRow, type MatchRow, type Message, type Profile } from './supabase';


type Rose = { person: Profile; note: string | null };
// People who said hi to me and I have not answered. Everyone gets the count; only Premium gets the people.
type LikesYou = { count: number; people: Profile[] };

type Store = {
  session: Session | null;
  loading: boolean;
  me: Profile | null;
  events: EventRow[];
  people: Profile[];
  matches: MatchRow[];
  roses: Rose[];
  likesYou: LikesYou;
  premium: boolean;
  going: Set<number>;
  theirEvents: Record<string, number[]>;
  liked: Set<string>;
  blocked: Set<string>;
  skipped: Set<string>;
  refresh: () => Promise<void>;
  saveProfile: (fields: Partial<Profile>) => Promise<void>;
  rsvp: (eventId: number, on: boolean) => Promise<void>;
  postEvent: (e: { title: string; category: string; venue: string; suburb: string; lat: number; lng: number; starts: Date; price: string; uni: string | null; url: string | null; details: string | null }) => Promise<void>;
  deleteEvent: (eventId: number) => Promise<void>;
  reportEvent: (eventId: number, reason: string) => Promise<void>;
  like: (p: Profile) => Promise<boolean>;
  sendRose: (p: Profile, note: string) => Promise<boolean>;
  skip: (p: Profile) => void;
  unskip: (p: Profile) => void;
  block: (p: Profile) => Promise<void>;
  report: (p: Profile, reason: string) => Promise<void>;
  messages: (matchId: number) => Promise<Message[]>;
  send: (matchId: number, body: string) => Promise<void>;
  upload: (uri: string, kind: 'photo' | 'voice' | 'video', ext: string, contentType: string) => Promise<string>;
  removeFiles: (paths: string[]) => Promise<void>;
  deleteAccount: () => Promise<void>;
  signOut: () => Promise<void>;
  findPerson: (id: string) => Promise<Profile | null>;
};

const Ctx = createContext<Store | null>(null);

export function useStore() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useStore outside StoreProvider');
  return v;
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [me, setMe] = useState<Profile | null>(null);
  const [events, setEvents] = useState<EventRow[]>([]);
  const [people, setPeople] = useState<Profile[]>([]);
  const [matches, setMatches] = useState<MatchRow[]>([]);
  const [roses, setRoses] = useState<Rose[]>([]);
  const [likesYou, setLikesYou] = useState<LikesYou>({ count: 0, people: [] });
  const [going, setGoing] = useState<Set<number>>(new Set());
  const [theirEvents, setTheirEvents] = useState<Record<string, number[]>>({});
  const [liked, setLiked] = useState<Set<string>>(new Set());
  const [blocked, setBlocked] = useState<Set<string>>(new Set());
  const [skipped, setSkipped] = useState<Set<string>>(new Set());
  const uid = session?.user.id ?? null;
  const uidRef = useRef<string | null>(null);
  uidRef.current = uid;

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); if (!data.session) setLoading(false); });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  const refresh = useCallback(async () => {
    const id = uidRef.current;
    if (!id) return;
    const prof = await supabase.from('profiles').select('*').eq('id', id).maybeSingle();
    if (prof.error) throw prof.error;
    const mine = prof.data ? normaliseProfile(prof.data) : null;
    setMe(mine);
    if (!mine) return;

    const [ev, rs, lk, bl, bb, pp, mt, rr, ly] = await Promise.all([
      supabase.from('events').select('*, rsvps(count)').gte('starts_at', new Date(Date.now() - 3600_000).toISOString()).order('starts_at').limit(300),
      supabase.from('rsvps').select('event_id').eq('user_id', id),
      supabase.from('likes').select('to_user').eq('from_user', id),
      supabase.from('blocks').select('blocked').eq('blocker', id),
      supabase.from('blocks').select('blocker').eq('blocked', id),
      supabase.from('profiles').select('*').neq('id', id).limit(300),
      supabase.from('matches').select('*').or(`user_a.eq.${id},user_b.eq.${id}`),
      supabase.from('roses').select('*').eq('to_user', id).order('created_at', { ascending: false }),
      supabase.rpc('likes_received'),
    ]);
    const goingSet = new Set<number>((rs.data ?? []).map((x: any) => x.event_id));
    const likedSet = new Set<string>((lk.data ?? []).map((x: any) => x.to_user));
    const blockedSet = new Set<string>([...(bl.data ?? []).map((x: any) => x.blocked), ...(bb.data ?? []).map((x: any) => x.blocker)]);
    setGoing(goingSet); setLiked(likedSet); setBlocked(blockedSet);

    setEvents((ev.data ?? []).filter((e: any) => !e.created_by || !blockedSet.has(e.created_by)).map((e: any): EventRow => ({
      id: e.id, title: e.title, category: e.category ?? 'Social', venue: e.venue, suburb: e.suburb, lat: e.lat, lng: e.lng,
      starts: new Date(e.starts_at), price: e.price ?? 'Free', uni: e.uni, going: e.rsvps?.[0]?.count ?? 0,
      source: e.source ?? 'highkey', url: e.url ?? null, details: e.details ?? null, createdBy: e.created_by ?? null,
    })));

    const all = (pp.data ?? []).map(normaliseProfile).filter((p) => !blockedSet.has(p.id));
    setPeople(all);
    if (all.length) {
      const rv = await supabase.from('rsvps').select('user_id,event_id').in('user_id', all.map((p) => p.id));
      const map: Record<string, number[]> = {};
      (rv.data ?? []).forEach((x: any) => { (map[x.user_id] = map[x.user_id] ?? []).push(x.event_id); });
      setTheirEvents(map);
    } else setTheirEvents({});
    const byId = new Map(all.map((p) => [p.id, p]));

    setMatches((mt.data ?? []).map((m: any): MatchRow | null => {
      const other = m.user_a === id ? m.user_b : m.user_a;
      const person = byId.get(other);
      return person ? { id: m.id, person, created_at: m.created_at } : null;
    }).filter(Boolean) as MatchRow[]);

    setRoses((rr.data ?? []).map((r: any) => {
      const person = byId.get(r.from_user);
      return person && !likedSet.has(person.id) ? { person, note: r.note as string | null } : null;
    }).filter(Boolean) as Rose[]);

    // likes_received only exists after supabase/06_premium.sql has been run; until then this stays empty
    const lyRows = (ly.error ? [] : ly.data ?? []) as { id: string | null; total: number }[];
    setLikesYou({
      count: lyRows[0]?.total ?? 0,
      people: lyRows.map((r) => (r.id ? byId.get(r.id) : undefined)).filter(Boolean) as Profile[],
    });
  }, []);

  // Log in to RevenueCat with the Supabase user id, so the webhook knows who paid
  useEffect(() => { if (uid) initPurchases(uid); }, [uid]);

  useEffect(() => {
    if (!uid) { setMe(null); setLoading(false); return; }
    setLoading(true);
    refresh().catch(() => {}).finally(() => setLoading(false));
  }, [uid, refresh]);

  const isMatch = useCallback(async (otherId: string) => {
    const id = uidRef.current!;
    const a = id < otherId ? id : otherId;
    const b = id < otherId ? otherId : id;
    const m = await supabase.from('matches').select('id').eq('user_a', a).eq('user_b', b);
    return !!(m.data && m.data.length);
  }, []);

  const premium = !!me?.premium_until && new Date(me.premium_until) > new Date();

  const value = useMemo<Store>(() => ({
    session, loading, me, events, people, matches, roses, likesYou, premium, going, theirEvents, liked, blocked, skipped, refresh,

    async saveProfile(fields) {
      const id = uidRef.current!;
      const { error } = await supabase.from('profiles').upsert({ id, ...fields });
      if (error) throw error;
      await refresh();
    },

    async rsvp(eventId, on) {
      const id = uidRef.current!;
      const r = on
        ? await supabase.from('rsvps').insert({ user_id: id, event_id: eventId })
        : await supabase.from('rsvps').delete().eq('user_id', id).eq('event_id', eventId);
      if (r.error && r.error.code !== '23505') throw r.error;
      await refresh();
    },

    async postEvent(e) {
      const id = uidRef.current!;
      const r = await supabase.from('events').insert({
        created_by: id, title: e.title, category: e.category, venue: e.venue, suburb: e.suburb, lat: e.lat, lng: e.lng,
        starts_at: e.starts.toISOString(), price: e.price || 'Free', uni: e.uni, url: e.url, details: e.details,
      });
      if (r.error) {
        if (/5 events a day/i.test(r.error.message)) throw new Error('You can post up to 5 events a day.');
        throw r.error;
      }
      await refresh();
    },

    async deleteEvent(eventId) {
      const r = await supabase.from('events').delete().eq('id', eventId);
      if (r.error) throw r.error;
      setEvents((l) => l.filter((x) => x.id !== eventId));
    },

    async reportEvent(eventId, reason) {
      const id = uidRef.current!;
      const r = await supabase.from('event_reports').insert({ reporter: id, event_id: eventId, reason });
      if (r.error && r.error.code !== '23505') throw r.error;
      setEvents((l) => l.filter((x) => x.id !== eventId));
    },

    async like(p) {
      const id = uidRef.current!;
      const r = await supabase.from('likes').insert({ from_user: id, to_user: p.id });
      if (r.error && r.error.code !== '23505') throw r.error;
      setLiked((x) => new Set(x).add(p.id));
      const matched = await isMatch(p.id);
      if (matched) await refresh();
      return matched;
    },

    async sendRose(p, note) {
      const id = uidRef.current!;
      const r = await supabase.from('roses').insert({ from_user: id, to_user: p.id, note: note || null });
      if (r.error) {
        if (/one rose|ROSE_LIMIT/i.test(r.error.message)) throw new Error("You have used this week's roses. Free members get 1 a week, Premium members get 3.");
        if (r.error.code === '23505') throw new Error(`You have already sent ${p.name} a rose. They will see it at the top of Discover.`);
        throw r.error;
      }
      setLiked((x) => new Set(x).add(p.id));
      const matched = await isMatch(p.id);
      if (matched) await refresh();
      return matched;
    },

    skip(p) { setSkipped((x) => new Set(x).add(p.id)); },
    // Skipped someone by accident: put them back in Discover
    unskip(p) { setSkipped((x) => { const n = new Set(x); n.delete(p.id); return n; }); },

    async block(p) {
      const id = uidRef.current!;
      const r = await supabase.from('blocks').insert({ blocker: id, blocked: p.id });
      if (r.error && r.error.code !== '23505') throw r.error;
      setBlocked((x) => new Set(x).add(p.id));
      setMatches((m) => m.filter((x) => x.person.id !== p.id));
      setPeople((l) => l.filter((x) => x.id !== p.id));
    },

    async report(p, reason) {
      const id = uidRef.current!;
      const r = await supabase.from('reports').insert({ reporter: id, reported: p.id, reason });
      if (r.error) throw r.error;
    },

    async messages(matchId) {
      const id = uidRef.current!;
      const r = await supabase.from('messages').select('*').eq('match_id', matchId).order('created_at');
      if (r.error) throw r.error;
      return (r.data ?? []).map((m: any): Message => ({ id: m.id, mine: m.sender === id, body: m.body, at: m.created_at }));
    },

    async send(matchId, body) {
      const id = uidRef.current!;
      const r = await supabase.from('messages').insert({ match_id: matchId, sender: id, body });
      if (r.error) throw r.error;
    },

    async upload(uri, kind, ext, contentType) {
      const id = uidRef.current!;
      const bytes = await (await fetch(uri)).arrayBuffer();
      const path = `${id}/${kind}-${Date.now()}.${ext}`;
      const up = await supabase.storage.from('media').upload(path, bytes, { contentType, upsert: false });
      if (up.error) throw up.error;
      return path;
    },

    async removeFiles(paths) {
      const clean = paths.filter((p) => p && !/^https?:/.test(p));
      if (clean.length) await supabase.storage.from('media').remove(clean);
    },

    async deleteAccount() {
      const r = await supabase.rpc('delete_my_account');
      if (r.error) throw r.error;
      await logoutPurchases();
      await supabase.auth.signOut();
    },

    async signOut() { await logoutPurchases(); await supabase.auth.signOut(); },

    async findPerson(id) {
      const hit = people.find((p) => p.id === id) ?? matches.find((m) => m.person.id === id)?.person;
      if (hit) return hit;
      const r = await supabase.from('profiles').select('*').eq('id', id).maybeSingle();
      return r.data ? normaliseProfile(r.data) : null;
    },
  }), [session, loading, me, events, people, matches, roses, likesYou, premium, going, theirEvents, liked, blocked, skipped, refresh, isMatch]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
