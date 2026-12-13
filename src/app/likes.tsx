import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from '../components/Text';
import { Avatar, Button, s } from '../components/ui';
import { useStore } from '../lib/store';
import { C } from '../lib/theme';

// People who said hi to you. Free members see how many; Premium members see who.
export default function Likes() {
  const { likesYou, premium } = useStore();
  const n = likesYou.count;

  return (
    <SafeAreaView style={s.screen}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
        <Pressable onPress={() => router.back()} hitSlop={12} accessibilityRole="button" accessibilityLabel="Close" style={{ alignSelf: 'flex-start', marginBottom: 10 }}>
          <Ionicons name="close" size={28} color={C.muted} />
        </Pressable>
        <Text style={s.big}>Likes you</Text>

        {n === 0 ? (
          <View style={s.empty}>
            <Text style={[s.sub, { textAlign: 'center' }]}>No new likes yet. Say you're going to a few events, so people can find you.</Text>
          </View>
        ) : premium ? (
          <View style={{ gap: 10 }}>
            <Text style={s.sub}>{n === 1 ? '1 person has' : `${n} people have`} said hi. Say hi back to match.</Text>
            {likesYou.people.map((p) => (
              <Pressable key={p.id} onPress={() => router.push(`/person/${p.id}`)} accessibilityRole="button"
                style={[s.card, { padding: 14, flexDirection: 'row', alignItems: 'center', gap: 14 }]}>
                <Avatar person={p} size={56} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 18, fontWeight: '800', color: C.ink }}>{p.name}, {p.age}{p.verified ? <Text style={{ color: C.purple }}> ✓</Text> : null}</Text>
                  <Text style={{ color: C.muted }}>{[p.job, p.suburb].filter(Boolean).join(' · ')}</Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color={C.muted} />
              </Pressable>
            ))}
          </View>
        ) : (
          <View style={[s.card, { padding: 22, alignItems: 'center' }]}>
            <Text style={{ fontSize: 44, fontWeight: '800', color: C.purple }}>{n}</Text>
            <Text style={{ fontSize: 18, fontWeight: '800', color: C.ink, marginBottom: 6 }}>{n === 1 ? 'person likes you' : 'people like you'}</Text>
            <Text style={[s.sub, { textAlign: 'center' }]}>Go Premium to see who they are and match straight away.</Text>
            <Button title="See who likes me" kind="purple" onPress={() => router.push('/premium')} style={{ alignSelf: 'stretch' }} />
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
