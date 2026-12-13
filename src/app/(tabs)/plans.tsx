import { router } from 'expo-router';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StoriesRow } from '../../components/Stories';
import { Text } from '../../components/Text';
import { Avatar, s } from '../../components/ui';
import { useStore } from '../../lib/store';
import { C } from '../../lib/theme';

export default function Plans() {
  const { matches } = useStore();
  return (
    <SafeAreaView style={s.screen} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
        <Text style={s.big}>Your plans</Text>
        <StoriesRow />
        {!matches.length ? (
          <View style={s.empty}>
            <Text style={{ fontWeight: '800', color: C.ink, fontSize: 16 }}>No plus ones yet.</Text>
            <Text style={[s.hint, { marginTop: 4 }]}>Say hi to someone in Discover.</Text>
          </View>
        ) : matches.map((m) => (
          <Pressable key={m.id} onPress={() => router.push(`/chat/${m.id}`)} accessibilityRole="button"
            style={[s.card, { flexDirection: 'row', alignItems: 'center', gap: 13, padding: 12, marginBottom: 12, borderRadius: 22 }]}>
            <Avatar person={m.person} size={54} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 18, fontWeight: '800', color: C.ink }}>{m.person.name}</Text>
              <Text style={{ fontSize: 14, color: C.muted }}>{m.person.suburb ?? ''}</Text>
            </View>
          </Pressable>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}
