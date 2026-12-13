import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';
import { MEDIA_BASE, SUPABASE_ANON_KEY, SUPABASE_URL } from './config';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { storage: AsyncStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
});

// Keep the login fresh only while the app is open
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}

export type Prompt = { q: string; a: string };

export type Profile = {
  id: string;
  name: string;
  age: number;
  suburb: string | null;
  uni: string | null;
  bio: string | null;
  interests: string[];
  job: string | null;
  height_cm: number | null;
  looking_for: string | null;
  drinks: string | null;
  smokes: string | null;
  languages: string | null;
  prompts: Prompt[];
  photos: string[];
  video: string | null;
  voice: string | null;
  premium_until: string | null;
  verified: boolean;
  is_admin: boolean;
};

export type EventRow = {
  id: number;
  title: string;
  category: string;
  venue: string | null;
  suburb: string | null;
  lat: number | null;
  lng: number | null;
  starts: Date;
  price: string;
  uni: string | null;
  going: number;
  source: string;
  url: string | null;
  details: string | null;
  createdBy: string | null;
};

export type MatchRow = { id: number; person: Profile; created_at: string };
export type Message = { id: number; mine: boolean; body: string; at: string };

export function mediaUrl(path: string | null | undefined): string {
  if (!path) return '';
  if (/^(https?:|file:|data:)/.test(path)) return path;
  return MEDIA_BASE + path;
}

export function normaliseProfile(p: any): Profile {
  return {
    id: p.id, name: p.name ?? 'Someone', age: p.age ?? 18, suburb: p.suburb ?? null, uni: p.uni ?? null,
    bio: p.bio ?? null, interests: p.interests ?? [], job: p.job ?? null, height_cm: p.height_cm ?? null,
    looking_for: p.looking_for ?? null, drinks: p.drinks ?? null, smokes: p.smokes ?? null,
    languages: p.languages ?? null, prompts: p.prompts ?? [], photos: p.photos ?? [],
    video: p.video ?? null, voice: p.voice ?? null, premium_until: p.premium_until ?? null, verified: !!p.verified, is_admin: !!p.is_admin,
  };
}
