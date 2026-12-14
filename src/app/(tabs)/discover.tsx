import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from '../../components/Text';
import { Avatar, Chip, Heading, s } from '../../components/ui';
import { useStore } from '../../lib/store';
import { mediaUrl, type Profile } from '../../lib/supabase';
import { C, CARD_SHADOW, colourFor, GRAD, SCRIM } from '../../lib/theme';

const FILTERS: [string, string][] = [['all', 'Everyone'], ['today', "Today's 5"], ['events', 'Same events'], ['uni', 'My uni'], ['voice', 'Has a voice note'], ['skipped', '↩︎ Skipped']];

export default function Discover() {
  const { me, people, going, theirEvents, liked, blocked, skipped, roses, unskip } = useStore();
  const [filter, setFilter] = useState('all');

  const available = useMemo(() => people.filter((p) => !liked.has(p.id) && !blocked.has(p.id) && !skipped.has(p.id)), [people, liked, blocked, skipped]);

  const list = useMemo(() => {
    // People you skipped, so you can go back to someone you skipped by accident
    if (filter === 'skipped') return people.filter((p) => skipped.has(p.id) && !liked.has(p.id) && !blocked.has(p.id));
    let l = available;
    if (filter === 'today') {
      let seed = 0;
      for (const c of new Date().toDateString()) seed = (seed * 31 + c.charCodeAt(0)) >>> 0;
      l = [...l].map((p, i) => ({ p, k: (seed + i * 2654435761) >>> 0 })).sort((a, b) => a.k - b.k).slice(0, 5).map((x) => x.p);
    }
    if (filter === 'events') l = l.filter((p) => (theirEvents[p.id] ?? []).some((e) => going.has(e)));
    if (filter === 'uni') l = l.filter((p) => p.uni && (!me?.uni || p.uni === me.uni));
    if (filter === 'voice') l = l.filter((p) => !!p.voice);
    // Verified people first
    return [...l].sort((a, b) => Number(b.verified) - Number(a.verified));
  }, [available, filter, me?.uni, theirEvents, going, people, skipped, liked, blocked]);

  return (
    <SafeAreaView style={s.screen} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
        <Text style={s.big}>Discover</Text>

        {roses.length ? (
          <View>
            <Heading>Roses for you</Heading>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 14, paddingBottom: 14 }}>
              {roses.map((r) => (
                <Pressable key={r.person.id} onPress={() => router.push(`/person/${r.person.id}`)} style={{ width: 92, alignItems: 'center' }}>
                  <View style={{ padding: 3, borderRadius: 50, borderWidth: 3, borderColor: C.pink }}><Avatar person={r.person} size={72} /></View>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: C.ink, marginTop: 5 }}>{r.person.name} 🌹</Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        ) : null}

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20, marginBottom: 12 }} contentContainerStyle={{ paddingHorizontal: 20, gap: 8, paddingVertical: 4 }}>
          {FILTERS.map(([k, label]) => <Chip key={k} label={label} on={filter === k} onPress={() => setFilter(k)} />)}
        </ScrollView>

        {!list.length ? (
          <View style={s.empty}>
            <Text style={{ fontWeight: '800', color: C.ink, fontSize: 16 }}>{filter === 'skipped' ? 'You haven’t skipped anyone.' : 'No one here right now.'}</Text>
            <Text style={[s.hint, { marginTop: 4 }]}>{filter === 'skipped' ? 'People you skip show up here, so you can go back to them.' : 'Try another filter, or go to an event.'}</Text>
          </View>
        ) : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 14 }}>
            {filter === 'skipped' ? <Text style={[s.hint, { width: '100%' }]}>Tap someone to see their profile again.</Text> : null}
            {list.map((p) => <Card key={p.id} p={p} same={(theirEvents[p.id] ?? []).some((e) => going.has(e))}
              onOpen={filter === 'skipped' ? () => unskip(p) : undefined} />)}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function Card({ p, same, onOpen }: { p: Profile; same: boolean; onOpen?: () => void }) {
  const first = p.photos[0];
  return (
    <Pressable onPress={() => { onOpen?.(); router.push(`/person/${p.id}`); }} style={[{ width: '48%', borderRadius: 26, overflow: 'hidden', backgroundColor: '#fff' }, CARD_SHADOW]} accessibilityRole="button" accessibilityLabel={`${p.name}, ${p.age}`}>
      <View style={{ aspectRatio: 3 / 4, backgroundColor: colourFor(p.name), alignItems: 'center', justifyContent: 'center' }}>
        {first ? <Image source={{ uri: mediaUrl(first) }} style={{ position: 'absolute', width: '100%', height: '100%' }} contentFit="cover" />
          : <Text style={{ fontSize: 56, fontWeight: '800', color: C.ink }}>{p.name[0]}</Text>}
        <LinearGradient colors={SCRIM} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 80 }} />
        {same ? <View style={{ position: 'absolute', top: 10, left: 10, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.88)', paddingHorizontal: 10, paddingVertical: 3 }}><Text style={{ fontSize: 11.5, fontWeight: '700', color: C.ink }}>Same event</Text></View> : null}
        {p.voice ? <View style={{ position: 'absolute', top: 10, right: 10, borderRadius: 999, overflow: 'hidden' }}><LinearGradient colors={GRAD} style={{ paddingHorizontal: 10, paddingVertical: 3 }}><Text style={{ fontSize: 11.5, fontWeight: '800', color: '#fff' }}>🎙️ Voice</Text></LinearGradient></View> : null}
      </View>
      <View style={{ padding: 11 }}>
        <Text style={{ fontSize: 17, fontWeight: '800', color: C.ink }} numberOfLines={1}>{p.name}, {p.age}{p.verified ? <Text style={{ color: C.purple }}> ✓</Text> : null}</Text>
        <Text style={{ fontSize: 12.5, color: C.muted }} numberOfLines={1}>{p.job || p.suburb || ' '}</Text>
      </View>
    </Pressable>
  );
}
