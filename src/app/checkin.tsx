import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, Share, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from '../components/Text';
import { Button, Chip, Field, s } from '../components/ui';
import { endCheckIn, friendMessage, getCheckIn, startCheckIn, type CheckIn } from '../lib/checkin';
import { useStore } from '../lib/store';
import { C } from '../lib/theme';

const HOURS = [1, 2, 3, 4];

export default function DateCheckIn() {
  const { matches } = useStore();
  const [active, setActive] = useState<CheckIn | null>(null);
  const [who, setWho] = useState('');
  const [where, setWhere] = useState('');
  const [hours, setHours] = useState(2);
  const [busy, setBusy] = useState(false);

  useEffect(() => { getCheckIn().then(setActive); }, []);

  async function start() {
    if (!who.trim() || !where.trim()) return Alert.alert('Almost there', 'Add who you are meeting and where.');
    setBusy(true);
    const c = await startCheckIn(who.trim(), where.trim(), new Date(Date.now() + hours * 3600_000));
    setActive(c);
    setBusy(false);
    Share.share({ message: friendMessage(c) }).catch(() => {});
  }

  async function safe() {
    const c = active;
    await endCheckIn();
    setActive(null);
    Alert.alert("Glad you're safe", 'Want to let your friend know?', [
      { text: 'No thanks', style: 'cancel' },
      { text: 'Tell my friend', onPress: () => Share.share({ message: `I'm safe, thanks for being my check-in${c ? ` (date with ${c.with})` : ''}.` }).catch(() => {}) },
    ]);
  }

  const ends = active ? new Date(active.endsAt).toLocaleTimeString('en-AU', { hour: 'numeric', minute: '2-digit' }) : '';

  return (
    <SafeAreaView style={s.screen}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <Pressable onPress={() => router.back()} hitSlop={12} accessibilityRole="button" accessibilityLabel="Close" style={{ alignSelf: 'flex-start', marginBottom: 10 }}>
          <Ionicons name="close" size={28} color={C.muted} />
        </Pressable>
        <Text style={s.big}>Date check-in</Text>

        {active ? (
          <>
            <View style={[s.card, { padding: 20, marginBottom: 16 }]}>
              <Text style={{ fontSize: 20, fontWeight: '800', color: C.ink }}>With {active.with}</Text>
              <Text style={{ color: C.muted, marginTop: 2 }}>{active.where}</Text>
              <Text style={{ color: C.ink, marginTop: 10 }}>We'll check on you at {ends}.</Text>
            </View>
            <Button title="I'm safe" kind="sage" onPress={safe} />
            <Button title="Share my plans again" kind="ghost" onPress={() => Share.share({ message: friendMessage(active) }).catch(() => {})} style={{ marginTop: 10 }} />
            <Button title="Call 000" kind="danger" onPress={() => Linking.openURL('tel:000')} style={{ marginTop: 24 }} />
            <Text style={[s.hint, { textAlign: 'center', marginTop: 8 }]}>If you are in danger, call 000.</Text>
          </>
        ) : (
          <>
            <Text style={s.sub}>Going on a date? Tell a friend where you'll be, and we'll remind you to check in. This stays on your phone.</Text>

            {matches.length ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
                {matches.slice(0, 8).map((m) => <Chip key={m.id} label={m.person.name} on={who === m.person.name} onPress={() => setWho(m.person.name)} />)}
              </View>
            ) : null}
            <Field label="Who are you meeting?" value={who} onChangeText={setWho} placeholder="Their name" />
            <Field label="Where?" value={where} onChangeText={setWhere} placeholder="Venue and suburb" />

            <Text style={s.label}>Check on me after</Text>
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 20 }}>
              {HOURS.map((h) => <Chip key={h} label={`${h} hr${h > 1 ? 's' : ''}`} on={hours === h} onPress={() => setHours(h)} />)}
            </View>

            <Button title="Start and tell a friend" kind="purple" onPress={start} loading={busy} />
            <Text style={[s.hint, { marginTop: 14 }]}>Tips: meet somewhere public, get there and home your own way, and keep your phone charged.</Text>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
