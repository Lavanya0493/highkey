import { router } from 'expo-router';
import { Alert, Linking, ScrollView, Share, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from '../../components/Text';
import { Avatar, Button, Heading, s } from '../../components/ui';
import { PRIVACY_URL, SUPPORT_URL, TERMS_URL } from '../../lib/config';
import { dayLong } from '../../lib/format';
import { profileComplete } from '../../lib/format';
import { useStore } from '../../lib/store';
import { C, GRAD } from '../../lib/theme';
import { LinearGradient } from 'expo-linear-gradient';

function Row({ left, right }: { left: string; right: string }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 13, borderTopWidth: 1, borderTopColor: C.line }}>
      <Text style={{ fontWeight: '500', color: C.ink }}>{left}</Text><Text style={{ fontWeight: '800', color: '#2f7a4d' }}>{right}</Text>
    </View>
  );
}

export default function You() {
  const { me, events, going, signOut, deleteAccount } = useStore();
  if (!me) return null;
  const pc = profileComplete(me);

  function sharePlans() {
    const g = events.filter((e) => going.has(e.id)).map((e) => `${e.title} (${dayLong(e.starts)}, ${e.venue ?? e.suburb})`).join('; ') || 'No events booked yet';
    Share.share({ message: `My plans on Highkey: ${g}` }).catch(() => {});
  }

  function confirmDelete() {
    Alert.alert('Delete your account?', 'This permanently deletes your profile, photos, matches and messages. It cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete my account', style: 'destructive', onPress: async () => {
        try { await deleteAccount(); } catch (e: any) { Alert.alert('Could not delete', e?.message ?? 'Please try again, or contact support.'); }
      } },
    ]);
  }

  return (
    <SafeAreaView style={s.screen} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 50 }}>
        <Text style={s.big}>You</Text>
        <View style={[s.card, { padding: 20, marginBottom: 20 }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <Avatar person={me} size={78} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 26, fontWeight: '800', color: C.ink }}>{me.name}, {me.age}</Text>
              <Text style={{ color: C.muted }}>{me.suburb ?? ''}</Text>
            </View>
          </View>
          <Heading>Profile {pc}% complete</Heading>
          <View style={{ height: 10, borderRadius: 5, backgroundColor: 'rgba(29,16,48,0.08)', overflow: 'hidden' }}>
            <LinearGradient colors={GRAD} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ height: 10, width: `${pc}%` }} />
          </View>
          <Text style={[s.hint, { marginVertical: 10 }]}>People who add photos, a voice note and prompts get far more replies.</Text>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button title="Edit profile" onPress={() => router.push('/edit-profile')} style={{ flex: 1 }} />
            <Button title="Preview" kind="ghost" onPress={() => router.push(`/person/${me.id}`)} style={{ flex: 1 }} />
          </View>
        </View>

        <View style={[s.card, { padding: 20, marginBottom: 20 }]}>
          <Text style={{ fontSize: 22, fontWeight: '800', color: C.ink, marginBottom: 6 }}>Staying safe</Text>
          <Row left="18 and over only" right="On" />
          <Row left="Report and block everywhere" right="On" />
          <Row left="Meet in public places" right="Always" />
          <Button title="Share my plans with a friend" kind="butter" onPress={sharePlans} style={{ marginTop: 12 }} />
        </View>

        <View style={[s.card, { padding: 20, marginBottom: 20 }]}>
          <Text style={{ fontSize: 22, fontWeight: '800', color: C.ink, marginBottom: 6 }}>About Highkey</Text>
          <Text style={{ paddingVertical: 12, fontWeight: '700', color: C.purple }} onPress={() => Linking.openURL(TERMS_URL)} accessibilityRole="link">Terms of use</Text>
          <Text style={{ paddingVertical: 12, fontWeight: '700', color: C.purple }} onPress={() => Linking.openURL(PRIVACY_URL)} accessibilityRole="link">Privacy policy</Text>
          <Text style={{ paddingVertical: 12, fontWeight: '700', color: C.purple }} onPress={() => Linking.openURL(SUPPORT_URL)} accessibilityRole="link">Help and contact</Text>
        </View>

        <Button title="Sign out" kind="ghost" onPress={signOut} style={{ marginBottom: 10 }} />
        <Button title="Delete my account" kind="danger" onPress={confirmDelete} />
        <Text style={[s.hint, { textAlign: 'center', marginTop: 16 }]}>In an emergency call 000.</Text>
      </ScrollView>
    </SafeAreaView>
  );
}
