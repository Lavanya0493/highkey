import { router } from 'expo-router';
import { Alert, Linking, Pressable, ScrollView, Share, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from '../../components/Text';
import { Avatar, Button, Heading, s } from '../../components/ui';
import { PRIVACY_URL, SUPPORT_URL, TERMS_URL } from '../../lib/config';
import { dayLong } from '../../lib/format';
import { profileComplete } from '../../lib/format';
import { useStore } from '../../lib/store';
import { C, GRAD, GRAD2 } from '../../lib/theme';
import { LinearGradient } from 'expo-linear-gradient';

function Row({ left, right }: { left: string; right: string }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 13, borderTopWidth: 1, borderTopColor: C.line }}>
      <Text style={{ fontWeight: '500', color: C.ink }}>{left}</Text><Text style={{ fontWeight: '800', color: '#2f7a4d' }}>{right}</Text>
    </View>
  );
}

export default function You() {
  const { me, events, going, signOut, deleteAccount, premium, likesYou } = useStore();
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
              <Text style={{ fontSize: 26, fontWeight: '800', color: C.ink }}>{me.name}, {me.age}{me.verified ? <Text style={{ color: C.purple }}> ✓</Text> : null}</Text>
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

        {/* Premium */}
        <Pressable onPress={() => router.push(premium ? '/likes' : '/premium')} accessibilityRole="button" style={{ marginBottom: 20 }}>
          <LinearGradient colors={GRAD2} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 26, padding: 20 }}>
            <Text style={{ color: '#fff', fontWeight: '800', fontSize: 13, letterSpacing: 0.6 }}>HIGHKEY PREMIUM</Text>
            <Text style={{ color: '#fff', fontWeight: '800', fontSize: 22, marginTop: 6 }}>
              {premium ? "You're Premium" : 'See who likes you'}
            </Text>
            <Text style={{ color: 'rgba(255,255,255,0.9)', marginTop: 4 }}>
              {premium
                ? `Active until ${new Date(me.premium_until!).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' })}`
                : 'And send 3 roses a week instead of 1.'}
            </Text>
          </LinearGradient>
        </Pressable>

        {!me.verified ? (
          <Pressable onPress={() => router.push('/verify')} accessibilityRole="button"
            style={[s.card, { padding: 18, marginBottom: 20, flexDirection: 'row', alignItems: 'center', gap: 12 }]}>
            <Text style={{ fontSize: 24, color: C.purple }}>✓</Text>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 17, fontWeight: '800', color: C.ink }}>Get verified</Text>
              <Text style={s.hint}>A quick selfie shows you're real. Verified people are shown first.</Text>
            </View>
          </Pressable>
        ) : null}

        {me.is_admin ? (
          <Button title="Safety admin" kind="ghost" onPress={() => router.push('/admin')} style={{ marginBottom: 20 }} />
        ) : null}

        <Pressable onPress={() => router.push('/likes')} accessibilityRole="button"
          style={[s.card, { padding: 18, marginBottom: 20, flexDirection: 'row', alignItems: 'center' }]}>
          <Text style={{ flex: 1, fontSize: 17, fontWeight: '800', color: C.ink }}>Likes you</Text>
          <Text style={{ fontSize: 17, fontWeight: '800', color: C.purple }}>{likesYou.count}</Text>
        </Pressable>

        <View style={[s.card, { padding: 20, marginBottom: 20 }]}>
          <Text style={{ fontSize: 22, fontWeight: '800', color: C.ink, marginBottom: 6 }}>Staying safe</Text>
          <Row left="18 and over only" right="On" />
          <Row left="Report and block everywhere" right="On" />
          <Row left="Meet in public places" right="Always" />
          <Button title="Date check-in" kind="purple" onPress={() => router.push('/checkin')} style={{ marginTop: 12 }} />
          <Button title="Share my plans with a friend" kind="butter" onPress={sharePlans} style={{ marginTop: 10 }} />
          <Button title="Dating and safety tips" kind="ghost" onPress={() => router.push('/tips')} style={{ marginTop: 10 }} />
        </View>

        <View style={[s.card, { padding: 20, marginBottom: 20 }]}>
          <Text style={{ fontSize: 22, fontWeight: '800', color: C.ink, marginBottom: 6 }}>About Highkey</Text>
          <Text style={{ paddingVertical: 12, fontWeight: '700', color: C.purple }} onPress={() => Linking.openURL(TERMS_URL)} accessibilityRole="link">Terms of use</Text>
          <Text style={{ paddingVertical: 12, fontWeight: '700', color: C.purple }} onPress={() => Linking.openURL(PRIVACY_URL)} accessibilityRole="link">Privacy policy</Text>
          <Text style={{ paddingVertical: 12, fontWeight: '700', color: C.purple }} onPress={() => Linking.openURL(SUPPORT_URL)} accessibilityRole="link">Help and contact</Text>
          <Text style={{ paddingVertical: 12, fontWeight: '700', color: C.purple }} onPress={() => router.push('/premium')} accessibilityRole="link">Restore purchases</Text>
        </View>

        <Button title="Sign out" kind="ghost" onPress={signOut} style={{ marginBottom: 10 }} />
        <Button title="Delete my account" kind="danger" onPress={confirmDelete} />
        <Text style={[s.hint, { textAlign: 'center', marginTop: 16 }]}>In an emergency call 000.</Text>
      </ScrollView>
    </SafeAreaView>
  );
}
