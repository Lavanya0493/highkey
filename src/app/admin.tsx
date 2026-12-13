import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from '../components/Text';
import { Button, Chip, s } from '../components/ui';
import { useStore } from '../lib/store';
import { mediaUrl, supabase } from '../lib/supabase';
import { C } from '../lib/theme';

type Verif = { id: number; user_id: string; selfie_path: string; pose: string; profiles: { name: string; photos: string[] } | null; selfieUrl?: string };
type Report = { id: number; reason: string | null; created_at: string; reported: string; reported_name: string; reported_photo: string | null; reporter_name: string; times_reported: number };

// Only people with profiles.is_admin = true can open this (the database checks too).
export default function Admin() {
  const { me } = useStore();
  const [tab, setTab] = useState<'selfies' | 'reports'>('selfies');
  const [verifs, setVerifs] = useState<Verif[]>([]);
  const [reports, setReports] = useState<Report[]>([]);

  const load = useCallback(async () => {
    const [v, r] = await Promise.all([
      supabase.from('verifications').select('id,user_id,selfie_path,pose,profiles(name,photos)').eq('status', 'pending').order('created_at'),
      supabase.rpc('admin_open_reports'),
    ]);
    const vs = ((v.data ?? []) as unknown as Verif[]);
    if (vs.length) {
      const signed = await supabase.storage.from('verifications').createSignedUrls(vs.map((x) => x.selfie_path), 600);
      vs.forEach((x, i) => { x.selfieUrl = signed.data?.[i]?.signedUrl ?? undefined; });
    }
    setVerifs(vs);
    setReports((r.data ?? []) as Report[]);
  }, []);

  useEffect(() => { load().catch(() => {}); }, [load]);

  if (!me?.is_admin) {
    return <SafeAreaView style={[s.screen, s.pad]}><Text style={s.sub}>This page is for the Highkey safety team.</Text></SafeAreaView>;
  }

  async function review(v: Verif, approve: boolean) {
    const { error } = await supabase.rpc('admin_review_verification', { vid: v.id, approve });
    if (error) return Alert.alert('Could not save', error.message);
    setVerifs((l) => l.filter((x) => x.id !== v.id));
  }

  function resolve(r: Report, ban: boolean) {
    const go = async () => {
      const { error } = await supabase.rpc('admin_resolve_report', { rid: r.id, ban });
      if (error) return Alert.alert('Could not save', error.message);
      setReports((l) => l.filter((x) => x.id !== r.id));
    };
    if (!ban) return go();
    Alert.alert(`Ban ${r.reported_name}?`, 'They will be hidden from everyone and their matches removed.', [
      { text: 'Cancel', style: 'cancel' }, { text: 'Ban', style: 'destructive', onPress: go },
    ]);
  }

  return (
    <SafeAreaView style={s.screen}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
        <Pressable onPress={() => router.back()} hitSlop={12} accessibilityRole="button" accessibilityLabel="Back" style={{ alignSelf: 'flex-start', marginBottom: 10 }}>
          <Ionicons name="chevron-back" size={28} color={C.muted} />
        </Pressable>
        <Text style={s.big}>Safety admin</Text>
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 16 }}>
          <Chip label={`Selfies (${verifs.length})`} on={tab === 'selfies'} onPress={() => setTab('selfies')} />
          <Chip label={`Reports (${reports.length})`} on={tab === 'reports'} onPress={() => setTab('reports')} />
        </View>

        {tab === 'selfies' ? (verifs.length === 0 ? <Text style={s.sub}>No selfies waiting.</Text> : verifs.map((v) => (
          <View key={v.id} style={[s.card, { padding: 16, marginBottom: 14 }]}>
            <Text style={{ fontWeight: '800', fontSize: 18, color: C.ink }}>{v.profiles?.name ?? 'Someone'}</Text>
            <Text style={[s.hint, { marginBottom: 10 }]}>Asked to: {v.pose}</Text>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Text style={s.label}>Selfie</Text>
                {v.selfieUrl ? <Image source={{ uri: v.selfieUrl }} style={{ width: '100%', aspectRatio: 3 / 4, borderRadius: 14 }} contentFit="cover" /> : null}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.label}>Profile photo</Text>
                {v.profiles?.photos?.[0] ? <Image source={{ uri: mediaUrl(v.profiles.photos[0]) }} style={{ width: '100%', aspectRatio: 3 / 4, borderRadius: 14 }} contentFit="cover" /> : <Text style={s.hint}>No photo</Text>}
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
              <Button title="Approve ✓" kind="sage" onPress={() => review(v, true)} style={{ flex: 1 }} />
              <Button title="Reject" kind="ghost" onPress={() => review(v, false)} style={{ flex: 1 }} />
            </View>
          </View>
        ))) : (reports.length === 0 ? <Text style={s.sub}>No open reports.</Text> : reports.map((r) => (
          <View key={r.id} style={[s.card, { padding: 16, marginBottom: 14 }]}>
            <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
              {r.reported_photo ? <Image source={{ uri: mediaUrl(r.reported_photo) }} style={{ width: 54, height: 54, borderRadius: 27 }} /> : null}
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: '800', fontSize: 17, color: C.ink }}>{r.reported_name}</Text>
                <Text style={s.hint}>Reported {r.times_reported} {r.times_reported === 1 ? 'time' : 'times'} · by {r.reporter_name}</Text>
              </View>
            </View>
            <Text style={{ marginVertical: 10, color: C.ink }}>{r.reason || 'No reason given'}</Text>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Button title="View" kind="ghost" onPress={() => router.push(`/person/${r.reported}`)} style={{ flex: 1 }} />
              <Button title="Dismiss" kind="ghost" onPress={() => resolve(r, false)} style={{ flex: 1 }} />
              <Button title="Ban" kind="danger" onPress={() => resolve(r, true)} style={{ flex: 1 }} />
            </View>
          </View>
        )))}
      </ScrollView>
    </SafeAreaView>
  );
}
