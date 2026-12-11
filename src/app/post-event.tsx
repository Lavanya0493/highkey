import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from '../components/Text';
import { Banner, Button, Chip, Choice, Field, s } from '../components/ui';
import { dayLong } from '../lib/format';
import { isClean, NOT_ALLOWED_MESSAGE } from '../lib/safety';
import { useStore } from '../lib/store';
import { C, EVENT_KINDS, SUBURB_LIST, SUBURBS, UNIS } from '../lib/theme';

// "7pm", "7:30pm", "19:30", "7.30 pm" -> [hours, minutes]
function parseTime(text: string): [number, number] | null {
  const m = text.trim().toLowerCase().replace('.', ':').match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/);
  if (!m) return null;
  let h = Number(m[1]);
  const min = Number(m[2] ?? 0);
  if (min > 59) return null;
  if (m[3]) { if (h < 1 || h > 12) return null; if (m[3] === 'pm' && h < 12) h += 12; if (m[3] === 'am' && h === 12) h = 0; }
  else if (h > 23) return null;
  return [h, min];
}

export default function PostEvent() {
  const { me, postEvent } = useStore();
  const days = useMemo(() => Array.from({ length: 14 }, (_, i) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + i); return d; }), []);
  const [title, setTitle] = useState('');
  const [kind, setKind] = useState<string | null>('Trivia');
  const [venue, setVenue] = useState('');
  const [suburb, setSuburb] = useState<string | null>(me?.suburb && SUBURBS[me.suburb] ? me.suburb : null);
  const [day, setDay] = useState(0);
  const [time, setTime] = useState('7pm');
  const [price, setPrice] = useState('Free');
  const [uni, setUni] = useState<string | null>(null);
  const [link, setLink] = useState('');
  const [details, setDetails] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function save() {
    setError('');
    const t = parseTime(time);
    if (title.trim().length < 3) return setError('Give the event a name.');
    if (!venue.trim()) return setError('Add the venue, for example the pub or club name.');
    if (!suburb) return setError('Pick the suburb.');
    if (!t) return setError('Write the start time like 7pm or 7:30pm.');
    if (![title, venue, details, price].every((x) => isClean(x))) return setError(NOT_ALLOWED_MESSAGE);
    const url = link.trim() ? (/^https?:\/\//i.test(link.trim()) ? link.trim() : `https://${link.trim()}`) : null;
    const starts = new Date(days[day]);
    starts.setHours(t[0], t[1], 0, 0);
    if (starts.getTime() < Date.now() - 3600_000) return setError('That time has already passed.');
    const [lat, lng] = SUBURBS[suburb];
    setSaving(true);
    try {
      await postEvent({
        title: title.trim(), category: kind ?? 'Social', venue: venue.trim(), suburb, lat, lng, starts,
        price: price.trim() || 'Free', uni, url, details: details.trim() || null,
      });
      Alert.alert('Event posted', 'People can now see it and say they are going.');
      router.back();
    } catch (e: any) {
      setError(e?.message ?? 'Could not post. Please try again.');
    } finally { setSaving(false); }
  }

  return (
    <SafeAreaView style={s.screen} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
          <Text style={s.big}>Post an event</Text>
          <Text style={[s.sub, { marginBottom: 16 }]}>Trivia, live music, comedy, a club night or a uni meetup. Anyone on Highkey can see it.</Text>

          <Field label="Event name" value={title} onChangeText={setTitle} placeholder="Tuesday pub trivia" maxLength={80} />
          <Choice label="What kind" options={EVENT_KINDS} value={kind} onChange={setKind} />
          <Field label="Venue" value={venue} onChangeText={setVenue} placeholder="The Preston Hotel" maxLength={80} />
          <Choice label="Suburb" options={SUBURB_LIST} value={suburb} onChange={setSuburb} />

          <Text style={s.label}>Day</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20, marginBottom: 14 }} contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}>
            {days.map((d, i) => <Chip key={i} label={i === 0 ? 'Today' : dayLong(d)} on={day === i} onPress={() => setDay(i)} />)}
          </ScrollView>

          <Field label="Start time" value={time} onChangeText={setTime} placeholder="7:30pm" autoCapitalize="none" />
          <Field label="Price" value={price} onChangeText={setPrice} placeholder="Free or $10" maxLength={30} />
          <Choice label="Only for a university? (optional)" options={UNIS} value={uni} onChange={setUni} allowNone />
          <Field label="Link for tickets or info (optional)" value={link} onChangeText={setLink} placeholder="instagram.com/..." autoCapitalize="none" keyboardType="url" />
          <Field label="Details (optional)" value={details} onChangeText={setDetails} placeholder="Teams of up to 6, prizes for the winners" multiline maxLength={400} />

          {error ? <Banner text={error} kind="error" /> : null}
          <Text style={[s.hint, { marginBottom: 12 }]}>Please only post real, public events. Events that get reported are hidden.</Text>
          <View style={{ gap: 10 }}>
            <Button title="Post event" onPress={save} loading={saving} />
            <Button title="Cancel" kind="ghost" onPress={() => router.back()} />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
