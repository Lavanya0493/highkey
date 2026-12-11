import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from '../components/Text';
import { Button, Choice, Field, s } from '../components/ui';
import { isClean, NOT_ALLOWED_MESSAGE } from '../lib/safety';
import { useStore } from '../lib/store';
import { SUBURB_LIST, UNIS } from '../lib/theme';

export default function Onboarding() {
  const { saveProfile, signOut } = useStore();
  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const [suburb, setSuburb] = useState<string | null>('Reservoir');
  const [uni, setUni] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function go() {
    const a = parseInt(age, 10);
    if (!name.trim()) return Alert.alert('Add your name', 'Just your first name is fine.');
    if (!isClean(name)) return Alert.alert('Name not allowed', NOT_ALLOWED_MESSAGE);
    if (!(a >= 18 && a <= 99)) return Alert.alert('You must be 18 or over', 'Highkey is only for adults.');
    setBusy(true);
    try {
      await saveProfile({ name: name.trim(), age: a, suburb, uni, bio: '', interests: [], prompts: [], photos: [] });
      setTimeout(() => router.push('/edit-profile'), 300);
    } catch (e: any) {
      Alert.alert('Could not save', e?.message ?? 'Please try again.');
    } finally { setBusy(false); }
  }

  return (
    <SafeAreaView style={s.screen}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={s.pad} keyboardShouldPersistTaps="handled">
          <Text style={s.big}>About you</Text>
          <Text style={s.sub}>Just the basics. Next you can add photos, a voice note and more.</Text>
          <Field label="First name" value={name} onChangeText={setName} maxLength={40} autoComplete="given-name" />
          <Field label="Age" value={age} onChangeText={setAge} keyboardType="number-pad" maxLength={2} />
          <Choice label="Suburb" options={SUBURB_LIST} value={suburb} onChange={setSuburb} />
          <Choice label="University (optional)" options={UNIS} value={uni} onChange={setUni} allowNone />
          <Button title="I am 18 or over. Continue" onPress={go} loading={busy} style={{ marginTop: 8 }} />
          <Button title="Sign out" kind="ghost" onPress={signOut} style={{ marginTop: 10 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
