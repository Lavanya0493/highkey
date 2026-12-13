import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Dimensions, Linking, Pressable, ScrollView, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text, TextInput } from '../../components/Text';
import { VideoIntro, VoiceNote } from '../../components/Media';
import { Button, Heading, Sheet, s } from '../../components/ui';
import { dayLong } from '../../lib/format';
import { REPORT_REASONS } from '../../lib/openers';
import { isClean, NOT_ALLOWED_MESSAGE } from '../../lib/safety';
import { useStore } from '../../lib/store';
import { mediaUrl, type Profile } from '../../lib/supabase';
import { C, CARD_SHADOW, colourFor, GRAD, GRAD2 } from '../../lib/theme';
import { SUPPORT_URL } from '../../lib/config';

const W = Dimensions.get('window').width;

function facts(p: Profile) {
  const a: string[] = [];
  if (p.job) a.push(`💼 ${p.job}`);
  if (p.height_cm) a.push(`📏 ${p.height_cm} cm`);
  if (p.suburb) a.push(`📍 ${p.suburb}`);
  if (p.uni) a.push(`🎓 ${p.uni}`);
  if (p.looking_for) a.push(`👀 ${p.looking_for}`);
  if (p.drinks) a.push(`🍷 Drinks: ${p.drinks}`);
  if (p.smokes) a.push(`🚬 Smokes: ${p.smokes}`);
  if (p.languages) a.push(`💬 ${p.languages}`);
  return a;
}

export default function PersonScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { me, premium, events, going, theirEvents, roses, findPerson, like, sendRose, skip, block, report, matches } = useStore();
  const [p, setP] = useState<Profile | null>(null);
  const [page, setPage] = useState(0);
  const [roseOpen, setRoseOpen] = useState(false);
  const [note, setNote] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [matched, setMatched] = useState<Profile | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (id === me?.id) setP(me);
    else if (id) findPerson(id).then(setP);
  }, [id, me, findPerson]);

  if (!p) return <SafeAreaView style={s.screen} />;
  const mine = p.id === me?.id;
  const rose = roses.find((r) => r.person.id === p.id);
  const evs = (theirEvents[p.id] ?? []).map((e) => events.find((x) => x.id === e)).filter(Boolean) as typeof events;
  const alreadyMatch = matches.some((m) => m.person.id === p.id);
  const imgs = p.photos.map(mediaUrl);

  function needPhoto() {
    if (!me?.photos.length) { Alert.alert('Add a photo first', 'Add at least one photo to your profile before you say hi.'); return true; }
    return false;
  }

  async function sayHi() {
    if (needPhoto()) return;
    setBusy(true);
    try {
      const ok = await like(p!);
      if (ok) setMatched(p); else { Alert.alert('Sent', 'They will see it if they say hi back.'); skip(p!); router.back(); }
    } catch (e: any) { Alert.alert('Could not save', e?.message ?? 'Please try again.'); }
    finally { setBusy(false); }
  }

  async function giveRose() {
    if (!isClean(note)) return Alert.alert('Not allowed', NOT_ALLOWED_MESSAGE);
    setRoseOpen(false);
    setBusy(true);
    try {
      const ok = await sendRose(p!, note.trim());
      setNote('');
      if (ok) setMatched(p); else { Alert.alert('Rose sent 🌹', `${p!.name} will see it first, with your note.`); skip(p!); router.back(); }
    } catch (e: any) {
      const limit = /roses/i.test(e?.message ?? '');
      Alert.alert(limit ? 'No roses left this week' : 'Could not send the rose', e?.message ?? 'Please try again.',
        limit && !premium ? [{ text: 'OK', style: 'cancel' }, { text: 'Go Premium', onPress: () => router.push('/premium') }] : undefined);
    }
    finally { setBusy(false); }
  }

  function doBlock() {
    setMenuOpen(false);
    Alert.alert(`Block ${p!.name}?`, 'You will not see each other any more.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Block', style: 'destructive', onPress: async () => { try { await block(p!); router.back(); } catch { Alert.alert('Could not block', 'Please try again.'); } } },
    ]);
  }
  function doReport() {
    setMenuOpen(false);
    Alert.alert(`Report ${p!.name}`, 'What is the problem?', [
      ...REPORT_REASONS.map((reason) => ({ text: reason, onPress: async () => {
        try { await report(p!, reason); await block(p!); Alert.alert('Thanks', 'A person on our team will review this. They have also been blocked.'); router.back(); }
        catch { Alert.alert('Could not send the report', 'Please try again.'); }
      } })),
      { text: 'Cancel', style: 'cancel' as const },
    ]);
  }

  return (
    <View style={s.screen}>
      <ScrollView contentContainerStyle={{ paddingBottom: 130 }}>
        <View>
          <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false}
            onScroll={(e: NativeSyntheticEvent<NativeScrollEvent>) => setPage(Math.round(e.nativeEvent.contentOffset.x / W))} scrollEventThrottle={16}>
            {(imgs.length ? imgs : ['']).map((u, i) => (
              <View key={i} style={{ width: W, height: W * 1.25, backgroundColor: colourFor(p.name), alignItems: 'center', justifyContent: 'center' }}>
                {u ? <Image source={{ uri: u }} style={{ width: '100%', height: '100%' }} contentFit="cover" />
                  : <Text style={{ fontSize: 110, fontWeight: '800', color: C.ink }}>{p.name[0]}</Text>}
              </View>
            ))}
          </ScrollView>
          <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Back"
            style={{ position: 'absolute', top: 54, left: 16, backgroundColor: 'rgba(255,255,255,0.9)', borderRadius: 999, paddingHorizontal: 16, paddingVertical: 9 }}>
            <Text style={{ fontWeight: '800', color: C.ink }}>← Back</Text>
          </Pressable>
        </View>
        {imgs.length > 1 ? (
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 12 }}>
            {imgs.map((_, i) => <View key={i} style={{ height: 7, width: i === page ? 20 : 7, borderRadius: 4, backgroundColor: i === page ? C.pink : 'rgba(29,16,48,0.18)' }} />)}
          </View>
        ) : null}

        <View style={{ padding: 20 }}>
          <Text style={{ fontSize: 40, fontWeight: '800', color: C.ink, letterSpacing: -1.4 }}>{p.name}, {p.age}{p.verified ? <Text style={{ color: C.purple }}> ✓</Text> : null}</Text>

          {rose ? (
            <View style={{ backgroundColor: '#FFD3E1', borderRadius: 20, padding: 14, marginTop: 12 }}>
              <Text style={{ fontWeight: '800', color: C.ink }}>🌹 {p.name} sent you a rose</Text>
              {rose.note ? <Text style={{ color: C.ink, marginTop: 4 }}>{rose.note}</Text> : null}
            </View>
          ) : null}

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 14 }}>
            {facts(p).map((f) => <View key={f} style={[{ backgroundColor: '#fff', borderRadius: 16, paddingHorizontal: 13, paddingVertical: 7 }, CARD_SHADOW]}><Text style={{ fontSize: 14, fontWeight: '600', color: C.ink }}>{f}</Text></View>)}
          </View>

          {p.bio ? <Text style={{ fontSize: 18, color: C.ink, lineHeight: 26, marginBottom: 4 }}>{p.bio}</Text> : null}

          {p.voice ? <><Heading>Voice note</Heading><VoiceNote path={p.voice} /></> : null}
          {p.video ? <><Heading>Video intro</Heading><VideoIntro path={p.video} /></> : null}

          {p.prompts.map((x, i) => (
            <LinearGradient key={i} colors={i % 2 ? GRAD : GRAD2} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[{ borderRadius: 24, padding: 18, marginVertical: 8 }, CARD_SHADOW]}>
              <Text style={{ fontSize: 12, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.8, color: 'rgba(255,255,255,0.8)' }}>{x.q}</Text>
              <Text style={{ fontSize: 21, fontWeight: '800', color: '#fff', marginTop: 5, lineHeight: 27 }}>{x.a}</Text>
            </LinearGradient>
          ))}

          {p.interests.length ? (
            <><Heading>Into</Heading>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>
                {p.interests.map((x) => <View key={x} style={{ backgroundColor: '#FFE1EC', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4 }}><Text style={{ fontSize: 13, fontWeight: '600', color: C.ink }}>{x}</Text></View>)}
              </View></>
          ) : null}

          {evs.length ? (
            <><Heading>Going to</Heading>
              {evs.map((e) => (
                <View key={e.id} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 13, borderTopWidth: 1, borderTopColor: C.line }}>
                  <Text style={{ fontWeight: '500', color: C.ink, flex: 1 }}>{e.title}</Text>
                  <Text style={{ fontWeight: '700', color: going.has(e.id) ? '#2f7a4d' : C.muted }}>{dayLong(e.starts)}{going.has(e.id) ? ' · you too' : ''}</Text>
                </View>
              ))}</>
          ) : null}

          {!mine ? (
            <View style={{ alignItems: 'center', marginTop: 18 }}>
              <Text style={{ color: C.muted, textDecorationLine: 'underline', fontWeight: '600' }} accessibilityRole="button" onPress={() => setMenuOpen(true)}>Report or block</Text>
            </View>
          ) : null}
        </View>
      </ScrollView>

      {!mine ? (
        <SafeAreaView edges={['bottom']} style={{ position: 'absolute', left: 0, right: 0, bottom: 0 }}>
          <View style={{ flexDirection: 'row', gap: 9, paddingHorizontal: 16, paddingBottom: 8 }}>
            <Button title="Skip" onPress={() => { skip(p); router.back(); }} style={{ flex: 1 }} />
            <Button title="🌹 Rose" kind="butter" onPress={() => { if (!needPhoto()) setRoseOpen(true); }} style={{ flex: 1 }} />
            <Button title={alreadyMatch ? 'Message' : 'Say hi'} loading={busy} onPress={() => {
              if (alreadyMatch) { const m = matches.find((x) => x.person.id === p.id)!; router.replace(`/chat/${m.id}`); } else sayHi();
            }} style={{ flex: 1.2 }} />
          </View>
        </SafeAreaView>
      ) : null}

      <Sheet visible={roseOpen} onClose={() => setRoseOpen(false)}>
        <Text style={{ fontSize: 28, fontWeight: '800', color: C.ink, marginBottom: 6 }}>Send a rose 🌹</Text>
        <Text style={[s.sub, { marginBottom: 12 }]}>You get one a week (3 with Premium). {p.name} will see it first, with your note.</Text>
        <TextInput value={note} onChangeText={setNote} multiline maxLength={200} placeholder="Say what you liked about their profile (optional)" placeholderTextColor={C.placeholder}
          style={[s.input, { minHeight: 90, textAlignVertical: 'top', marginBottom: 14 }]} />
        <Button title="Send rose" onPress={giveRose} />
      </Sheet>

      <Sheet visible={menuOpen} onClose={() => setMenuOpen(false)}>
        <Text style={{ fontSize: 26, fontWeight: '800', color: C.ink, marginBottom: 12 }}>{p.name}</Text>
        <Button title="Block" onPress={doBlock} style={{ marginBottom: 10 }} />
        <Button title="Report to our team" onPress={doReport} />
        <Text style={[s.hint, { textAlign: 'center', marginTop: 14 }]}>Reports are reviewed by a person. In an emergency call 000.</Text>
        <Text style={{ textAlign: 'center', color: C.purple, fontWeight: '700', marginTop: 10 }} onPress={() => Linking.openURL(SUPPORT_URL)}>Contact support</Text>
      </Sheet>

      <Sheet visible={!!matched} onClose={() => { setMatched(null); router.back(); }}>
        {matched ? (
          <View style={{ alignItems: 'center' }}>
            <Text style={{ fontSize: 36, fontWeight: '800', color: C.ink, marginBottom: 8 }}>Plus one! 🎟️</Text>
            <Text style={[s.sub, { textAlign: 'center' }]}>You and {matched.name} both said hi.</Text>
            <Button title="Say hello" onPress={() => {
              const m = matches.find((x) => x.person.id === matched.id);
              setMatched(null);
              if (m) router.replace(`/chat/${m.id}`); else router.back();
            }} style={{ alignSelf: 'stretch' }} />
            <Text style={{ color: C.muted, fontWeight: '700', marginTop: 14 }} onPress={() => { setMatched(null); router.back(); }}>Later</Text>
          </View>
        ) : null}
      </Sheet>
    </View>
  );
}
