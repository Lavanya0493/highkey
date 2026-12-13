import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from '../components/Text';
import { Button, s } from '../components/ui';
import { useStore } from '../lib/store';
import { supabase } from '../lib/supabase';
import { C } from '../lib/theme';

const POSES = [
  'Hold up a peace sign ✌️ next to your face',
  'Touch your nose with one finger',
  'Give a thumbs up 👍 next to your face',
  'Put your hand flat on your forehead',
  'Hold up three fingers next to your cheek',
];

// Selfie verification: copy a random pose; the safety admin compares it with the profile photos.
// The selfie is private (only the person and the admin can see it) and is never shown on the profile.
export default function Verify() {
  const { me } = useStore();
  const uid = me?.id ?? '';
  const pose = useMemo(() => POSES[Math.floor(Math.random() * POSES.length)], []);
  const [selfie, setSelfie] = useState<{ uri: string; mime: string } | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!uid) return;
    supabase.from('verifications').select('status').eq('user_id', uid).order('created_at', { ascending: false }).limit(1)
      .then(({ data }) => setStatus(data?.[0]?.status ?? null));
  }, [uid]);

  async function takeSelfie() {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return Alert.alert('Camera needed', 'Allow camera access for Highkey in your iPhone Settings to get verified.');
    const r = await ImagePicker.launchCameraAsync({ cameraType: ImagePicker.CameraType.front, quality: 0.6 });
    if (!r.canceled && r.assets[0]) setSelfie({ uri: r.assets[0].uri, mime: r.assets[0].mimeType ?? 'image/jpeg' });
  }

  async function submit() {
    if (!selfie) return;
    if (!me?.photos.length) return Alert.alert('Add a photo first', 'We compare your selfie with your profile photos, so add at least one photo first.');
    setBusy(true);
    try {
      const bytes = await (await fetch(selfie.uri)).arrayBuffer();
      const path = `${uid}/${Date.now()}.jpg`;
      const up = await supabase.storage.from('verifications').upload(path, bytes, { contentType: selfie.mime });
      if (up.error) throw up.error;
      const { error } = await supabase.from('verifications').insert({ user_id: uid, selfie_path: path, pose });
      if (error) throw error;
      Alert.alert('Sent for review', 'We usually check within a day. You will get a ✓ on your profile once it is approved.');
      router.back();
    } catch (e: any) {
      Alert.alert('Could not send it', e?.message ?? 'Please try again.');
    } finally { setBusy(false); }
  }

  return (
    <SafeAreaView style={s.screen}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
        <Pressable onPress={() => router.back()} hitSlop={12} accessibilityRole="button" accessibilityLabel="Close" style={{ alignSelf: 'flex-start', marginBottom: 10 }}>
          <Ionicons name="close" size={28} color={C.muted} />
        </Pressable>

        {me?.verified ? (
          <>
            <Text style={s.big}>You're verified ✓</Text>
            <Text style={s.sub}>Thanks for keeping Highkey real.</Text>
          </>
        ) : (
          <>
            <Text style={s.big}>Get verified</Text>
            <Text style={s.sub}>Copy a pose in a quick selfie. We check it against your photos, then add a ✓ to your profile. Your selfie stays private and is never shown to anyone else.</Text>

            {status === 'pending' ? (
              <View style={[s.card, { padding: 18 }]}>
                <Text style={{ fontWeight: '700', color: C.ink }}>Your selfie is being checked. Your ✓ will appear soon.</Text>
              </View>
            ) : (
              <>
                {status === 'rejected' ? (
                  <Text style={{ color: C.danger, marginBottom: 10 }}>Your last selfie did not match your photos. Please try again in good light, with your face clearly showing.</Text>
                ) : null}
                <View style={[s.card, { padding: 18, marginBottom: 16 }]}>
                  <Text style={s.label}>Copy this pose</Text>
                  <Text style={{ fontSize: 22, fontWeight: '800', color: C.ink }}>{pose}</Text>
                </View>
                {selfie ? <Image source={{ uri: selfie.uri }} style={{ width: '100%', aspectRatio: 3 / 4, borderRadius: 22, marginBottom: 14 }} contentFit="cover" /> : null}
                <Button title={selfie ? 'Retake selfie' : 'Take selfie'} kind={selfie ? 'ghost' : 'purple'} onPress={takeSelfie} />
                {selfie ? <Button title="Send for checking" kind="purple" onPress={submit} loading={busy} style={{ marginTop: 10 }} /> : null}
              </>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
