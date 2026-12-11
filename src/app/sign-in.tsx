import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Linking, Platform, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from '../components/Text';
import { Button, Field, s } from '../components/ui';
import { PRIVACY_URL, REVIEW_EMAIL, TERMS_URL } from '../lib/config';
import { supabase } from '../lib/supabase';
import { C, GRAD } from '../lib/theme';

export default function SignIn() {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  async function sendCode() {
    const e = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return Alert.alert('Check your email', 'Enter a valid email address.');
    if (e === REVIEW_EMAIL) return setSent(true); // App Review account: no email, the code is its password
    setBusy(true);
    const { error } = await supabase.auth.signInWithOtp({ email: e, options: { shouldCreateUser: true } });
    setBusy(false);
    if (error) return Alert.alert('Could not send the code', error.message);
    setSent(true);
  }

  async function verify() {
    if (code.trim().length < 6) return Alert.alert('Enter the code', 'Type the code from your email.');
    setBusy(true);
    const e = email.trim().toLowerCase();
    const { error } = e === REVIEW_EMAIL
      ? await supabase.auth.signInWithPassword({ email: e, password: code.trim() })
      : await supabase.auth.verifyOtp({ email: e, token: code.trim(), type: 'email' });
    setBusy(false);
    if (error) Alert.alert('That code did not work', 'Check it and try again, or send a new one.');
  }

  return (
    <SafeAreaView style={s.screen}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={[s.pad, { flexGrow: 1, justifyContent: 'center' }]} keyboardShouldPersistTaps="handled">
          <LinearGradient colors={GRAD} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
            style={{ width: 72, height: 72, borderRadius: 24, alignItems: 'center', justifyContent: 'center', marginBottom: 22 }}>
            <Text style={{ fontSize: 40, color: C.onAccent, fontWeight: '800' }}>h</Text>
          </LinearGradient>
          <Text style={{ fontSize: 48, fontWeight: '800', color: C.pink, letterSpacing: -2 }}>highkey</Text>
          <Text style={{ fontSize: 24, fontWeight: '800', color: C.ink, marginTop: 6, letterSpacing: -0.6, lineHeight: 29 }}>Go out. Meet someone there.</Text>
          <Text style={[s.sub, { marginTop: 10, marginBottom: 28 }]}>Find things on near you or at your uni, see who is going, and invite someone along. No endless swiping.</Text>

          {!sent ? (
            <>
              <Field label="Your email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address"
                autoComplete="email" textContentType="emailAddress" placeholder="name@example.com" />
              <Button title="Send me a code" onPress={sendCode} loading={busy} />
            </>
          ) : (
            <>
              <Text style={[s.sub, { marginBottom: 14 }]}>We emailed a code to {email.trim()}. It can take a minute, so check spam too.</Text>
              <Field label="Code" value={code} onChangeText={setCode} keyboardType="number-pad" autoComplete="one-time-code"
                textContentType="oneTimeCode" maxLength={12} placeholder="123456" />
              <Button title="Continue" onPress={verify} loading={busy} />
              <Button title="Use a different email" kind="ghost" onPress={() => { setSent(false); setCode(''); }} style={{ marginTop: 10 }} />
            </>
          )}

          <View style={{ marginTop: 28 }}>
            <Text style={[s.hint, { textAlign: 'center' }]}>
              You must be 18 or older. By continuing you agree to our{' '}
              <Text style={{ color: C.purple, fontWeight: '700' }} onPress={() => Linking.openURL(TERMS_URL)}>Terms</Text> and{' '}
              <Text style={{ color: C.purple, fontWeight: '700' }} onPress={() => Linking.openURL(PRIVACY_URL)}>Privacy Policy</Text>.
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
