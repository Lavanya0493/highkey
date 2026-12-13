import { useFocusEffect, router } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';
import { useStore } from '../lib/store';
import { loadRings, pickStoryPhoto, postStory, type Ring } from '../lib/stories';
import { isClean, NOT_ALLOWED_MESSAGE } from '../lib/safety';
import { C } from '../lib/theme';
import { Text, TextInput } from './Text';
import { Avatar, Button, Sheet, s } from './ui';

// The row of story circles at the top of Plans: "Your story" first, then matches with a live story.
export function StoriesRow() {
  const { me, matches } = useStore();
  const [rings, setRings] = useState<Ring[] | null>(null);
  const [adding, setAdding] = useState<{ uri: string; mime: string } | null>(null);
  const [caption, setCaption] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => { loadRings().then(setRings); }, []);
  useFocusEffect(load);

  if (!me || rings === null) return null; // stories are not switched on in the database yet
  const mineLive = rings.some((r) => r.is_me);
  const others = rings.filter((r) => !r.is_me).map((r) => ({ r, p: matches.find((m) => m.person.id === r.user_id)?.person })).filter((x) => x.p);

  function choose() {
    Alert.alert('Add to your story', 'Your matches can see it for 24 hours.', [
      { text: 'Take a photo', onPress: () => pickStoryPhoto('camera').then((p) => p && setAdding(p)) },
      { text: 'Choose a photo', onPress: () => pickStoryPhoto('library').then((p) => p && setAdding(p)) },
      { text: 'Cancel', style: 'cancel' },
    ]);
  }

  async function post() {
    if (!adding) return;
    if (!isClean(caption)) return Alert.alert('Not allowed', NOT_ALLOWED_MESSAGE);
    setBusy(true);
    const ok = await postStory(me!.id, adding, caption);
    setBusy(false);
    if (ok) { setAdding(null); setCaption(''); load(); }
  }

  const ring = (on: boolean) => ({ padding: 3, borderRadius: 40, borderWidth: 2.5, borderColor: on ? C.pink : C.line });

  return (
    <View style={{ marginBottom: 18 }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 14 }}>
        <Pressable onPress={() => (mineLive ? router.push(`/story/${me.id}`) : choose())} onLongPress={choose} accessibilityRole="button"
          accessibilityLabel={mineLive ? 'View your story' : 'Add to your story'} style={{ alignItems: 'center', width: 72 }}>
          <View style={ring(mineLive)}>
            <Avatar person={me} size={60} />
            {!mineLive ? (
              <View style={{ position: 'absolute', right: -2, bottom: -2, width: 24, height: 24, borderRadius: 12, backgroundColor: C.purple, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: C.bg }}>
                <Text style={{ color: '#fff', fontWeight: '800', fontSize: 15, lineHeight: 18 }}>+</Text>
              </View>
            ) : null}
          </View>
          <Text style={[s.hint, { marginTop: 4 }]} numberOfLines={1}>{mineLive ? 'Your story' : 'Add story'}</Text>
        </Pressable>
        {others.map(({ r, p }) => (
          <Pressable key={r.user_id} onPress={() => router.push(`/story/${r.user_id}`)} accessibilityRole="button" accessibilityLabel={`${p!.name}'s story`} style={{ alignItems: 'center', width: 72 }}>
            <View style={ring(true)}><Avatar person={p!} size={60} /></View>
            <Text style={[s.hint, { marginTop: 4, color: C.ink }]} numberOfLines={1}>{p!.name}</Text>
          </Pressable>
        ))}
      </ScrollView>
      {mineLive ? <Text style={[s.hint, { marginTop: 6 }]} onPress={choose}>+ Add another to your story</Text> : null}

      <Sheet visible={!!adding} onClose={() => setAdding(null)}>
        <Text style={{ fontSize: 26, fontWeight: '800', color: C.ink, marginBottom: 8 }}>Add a caption</Text>
        <TextInput value={caption} onChangeText={setCaption} maxLength={150} placeholder="At trivia tonight, who's in?" placeholderTextColor={C.placeholder}
          style={[s.input, { marginBottom: 14 }]} />
        <Button title="Post story" kind="purple" onPress={post} loading={busy} />
      </Sheet>
    </View>
  );
}
