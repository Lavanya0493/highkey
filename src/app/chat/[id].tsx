import { LinearGradient } from 'expo-linear-gradient';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text, TextInput } from '../../components/Text';
import { Avatar, Button, Sheet, s } from '../../components/ui';
import { dayLong, inviteText, isInvite, timeLabel } from '../../lib/format';
import { openers, REPORT_REASONS } from '../../lib/openers';
import { isClean, NOT_ALLOWED_MESSAGE } from '../../lib/safety';
import { useStore } from '../../lib/store';
import type { Message } from '../../lib/supabase';
import { C, GRAD } from '../../lib/theme';

export default function Chat() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const matchId = Number(id);
  const { matches, events, going, theirEvents, messages, send, block, report } = useStore();
  const match = matches.find((m) => m.id === matchId);
  const [list, setList] = useState<Message[]>([]);
  const [text, setText] = useState('');
  const [inviteOpen, setInviteOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const scroller = useRef<any>(null);

  const load = useCallback(async () => {
    try { setList(await messages(matchId)); } catch { /* try again on the next poll */ }
  }, [messages, matchId]);

  useEffect(() => {
    load();
    const t = setInterval(load, 4000);
    return () => clearInterval(t);
  }, [load]);

  useEffect(() => { setTimeout(() => scroller.current?.scrollToEnd({ animated: true }), 80); }, [list.length]);

  if (!match) return <SafeAreaView style={s.screen} />;
  const other = match.person;

  async function submit() {
    const v = text.trim();
    if (!v) return;
    if (!isClean(v)) return Alert.alert('Not allowed', NOT_ALLOWED_MESSAGE);
    setText('');
    try { await send(matchId, v); await load(); } catch { setText(v); Alert.alert('Could not send', 'Please try again.'); }
  }

  async function invite(eventId: number) {
    const e = events.find((x) => x.id === eventId);
    if (!e) return;
    setInviteOpen(false);
    try { await send(matchId, `[invite:${e.id}] ${e.title} · ${dayLong(e.starts)} ${timeLabel(e.starts)}`); await load(); }
    catch { Alert.alert('Could not send', 'Please try again.'); }
  }

  const pickable = events.filter((e) => going.has(e.id));
  const inviteList = pickable.length ? pickable : events.slice(0, 4);

  return (
    <SafeAreaView style={s.screen} edges={['bottom']}>
      <Stack.Screen options={{
        headerTitle: () => (
          <Pressable onPress={() => router.push(`/person/${other.id}`)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }} accessibilityRole="button">
            <Avatar person={other} size={34} /><Text style={{ fontSize: 18, fontWeight: '800', color: C.ink }}>{other.name}</Text>
          </Pressable>
        ),
        headerRight: () => <Text style={{ color: C.pink, fontWeight: '700' }} onPress={() => setMenuOpen(true)} accessibilityRole="button">More</Text>,
      }} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }} keyboardVerticalOffset={90}>
        <ScrollView ref={scroller} contentContainerStyle={{ padding: 16 }}>
          {!list.length ? (
            <View style={{ marginVertical: 12 }}>
              <Text style={[s.hint, { textAlign: 'center', marginBottom: 12 }]}>You matched. Say hello, or invite {other.name} to an event.</Text>
              <Text style={s.label}>Need an opener? Tap one to use it</Text>
              {openers(other, (theirEvents[other.id] ?? []).filter((e) => going.has(e)).map((e) => events.find((x) => x.id === e)).filter(Boolean) as typeof events).map((o) => (
                <Pressable key={o} onPress={() => setText(o)} accessibilityRole="button" style={[s.card, { padding: 14, marginBottom: 8 }]}>
                  <Text style={{ color: C.ink }}>{o}</Text>
                </Pressable>
              ))}
            </View>
          ) : null}
          {list.map((m) => {
            const inv = isInvite(m.body);
            const bubble = (
              <View style={{ maxWidth: '82%', alignSelf: m.mine ? 'flex-end' : 'flex-start', marginVertical: 5 }}>
                {m.mine && !inv ? (
                  <LinearGradient colors={GRAD} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ padding: 12, paddingHorizontal: 15, borderRadius: 22, borderBottomRightRadius: 6 }}>
                    <Text style={{ color: '#fff', fontSize: 15 }}>{m.body}</Text>
                  </LinearGradient>
                ) : (
                  <View style={{ padding: 12, paddingHorizontal: 15, borderRadius: 22, backgroundColor: inv ? C.butter : '#fff', borderBottomLeftRadius: m.mine ? 22 : 6, borderBottomRightRadius: m.mine ? 6 : 22 }}>
                    {inv ? <Text style={{ fontWeight: '800', color: C.ink }}>🎟️ Invite</Text> : null}
                    <Text style={{ color: C.ink, fontSize: 15 }}>{inv ? inviteText(m.body) : m.body}</Text>
                  </View>
                )}
              </View>
            );
            return <View key={m.id}>{bubble}</View>;
          })}
        </ScrollView>

        <View style={{ paddingHorizontal: 14, paddingBottom: 8 }}>
          <View style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>
            <Button title="Invite to an event" kind="butter" onPress={() => setInviteOpen(true)} style={{ flex: 1 }} />
            <Button title="View profile" onPress={() => router.push(`/person/${other.id}`)} style={{ flex: 1 }} />
          </View>
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
            <TextInput value={text} onChangeText={setText} placeholder="Write a message" placeholderTextColor={C.placeholder} maxLength={1000} style={[s.input, { flex: 1 }]} onSubmitEditing={submit} returnKeyType="send" />
            <Button title="Send" onPress={submit} />
          </View>
        </View>
      </KeyboardAvoidingView>

      <Sheet visible={inviteOpen} onClose={() => setInviteOpen(false)}>
        <Text style={{ fontSize: 26, fontWeight: '800', color: C.ink, marginBottom: 12 }}>Pick an event</Text>
        {!inviteList.length ? <Text style={s.hint}>No events yet.</Text> : inviteList.map((e) => (
          <Pressable key={e.id} onPress={() => invite(e.id)} style={[s.card, { padding: 14, marginBottom: 10 }]}>
            <Text style={{ fontWeight: '800', color: C.ink }}>{e.title}</Text>
            <Text style={{ color: C.muted, fontSize: 14 }}>{dayLong(e.starts)} · {e.suburb}</Text>
          </Pressable>
        ))}
      </Sheet>

      <Sheet visible={menuOpen} onClose={() => setMenuOpen(false)}>
        <Text style={{ fontSize: 26, fontWeight: '800', color: C.ink, marginBottom: 12 }}>{other.name}</Text>
        <Button title="Block" style={{ marginBottom: 10 }} onPress={() => {
          setMenuOpen(false);
          Alert.alert(`Block ${other.name}?`, 'You will not see each other any more.', [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Block', style: 'destructive', onPress: async () => { try { await block(other); router.back(); } catch { Alert.alert('Could not block', 'Please try again.'); } } },
          ]);
        }} />
        <Button title="Date check-in" kind="purple" style={{ marginBottom: 10 }} onPress={() => { setMenuOpen(false); router.push('/checkin'); }} />
        <Button title="Report to our team" onPress={() => {
          setMenuOpen(false);
          Alert.alert(`Report ${other.name}`, 'What happened?', [
            ...REPORT_REASONS.map((reason) => ({ text: reason, onPress: async () => {
              try { await report(other, `${reason} (chat)`); await block(other); Alert.alert('Thanks', 'A person on our team will review this. They have also been blocked.'); router.back(); }
              catch { Alert.alert('Could not send the report', 'Please try again.'); }
            } })),
            { text: 'Cancel', style: 'cancel' as const },
          ]);
        }} />
        <Text style={[s.hint, { textAlign: 'center', marginTop: 14 }]}>Reports are reviewed by a person. In an emergency call 000.</Text>
      </Sheet>
    </SafeAreaView>
  );
}
