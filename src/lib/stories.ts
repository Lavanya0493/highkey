// Stories: a photo with an optional caption that disappears after 24 hours. Only matches can see them.
// Database: supabase/08_stories.sql. Files live in the private "stories" bucket, one folder per person.
import * as ImagePicker from 'expo-image-picker';
import { Alert } from 'react-native';
import { supabase } from './supabase';

export type Ring = { user_id: string; stories: number; latest: string; is_me: boolean };
export type Story = { id: number; user_id: string; media_path: string; caption: string | null; created_at: string };

// null = stories are not set up in the database yet (the row stays hidden)
export async function loadRings(): Promise<Ring[] | null> {
  const { data, error } = await supabase.rpc('story_rings');
  return error ? null : ((data as Ring[]) ?? []);
}

export async function loadStories(userId: string): Promise<Story[]> {
  const { data } = await supabase.from('stories').select('id,user_id,media_path,caption,created_at')
    .eq('user_id', userId).gt('expires_at', new Date().toISOString()).order('created_at', { ascending: true });
  return (data as Story[]) ?? [];
}

export async function storyUrl(path: string): Promise<string | null> {
  const { data } = await supabase.storage.from('stories').createSignedUrl(path, 3600);
  return data?.signedUrl ?? null;
}

export async function pickStoryPhoto(source: 'camera' | 'library'): Promise<{ uri: string; mime: string } | null> {
  const perm = source === 'camera' ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) { Alert.alert('Access needed', `Allow ${source === 'camera' ? 'camera' : 'photos'} access for Highkey in your iPhone Settings.`); return null; }
  const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.7, allowsEditing: true, aspect: [9, 16] };
  const r = source === 'camera' ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
  if (r.canceled || !r.assets[0]) return null;
  return { uri: r.assets[0].uri, mime: r.assets[0].mimeType ?? 'image/jpeg' };
}

export async function postStory(me: string, photo: { uri: string; mime: string }, caption: string): Promise<boolean> {
  const ext = photo.mime === 'image/png' ? 'png' : 'jpg';
  const path = `${me}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const bytes = await (await fetch(photo.uri)).arrayBuffer();
  const up = await supabase.storage.from('stories').upload(path, bytes, { contentType: photo.mime });
  if (up.error) { Alert.alert('Story not posted', up.error.message); return false; }
  const { error } = await supabase.from('stories').insert({ user_id: me, media_path: path, caption: caption.trim() || null });
  if (error) {
    await supabase.storage.from('stories').remove([path]);
    Alert.alert('Story not posted', /row-level/.test(error.message) ? 'You can have up to 10 stories at a time.' : error.message);
    return false;
  }
  return true;
}

export async function deleteStory(s: Story) {
  await supabase.storage.from('stories').remove([s.media_path]);
  await supabase.from('stories').delete().eq('id', s.id);
}

export function timeAgo(iso: string) {
  const mins = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  return mins < 60 ? `${mins}m` : `${Math.round(mins / 60)}h`;
}
