import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from '../../components/Text';
import { useStore } from '../../lib/store';
import { deleteStory, loadStories, storyUrl, timeAgo, type Story } from '../../lib/stories';

// Full-screen story viewer. Tap the right side for the next photo, the left side to go back.
export default function StoryViewer() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { me, matches } = useStore();
  const [list, setList] = useState<Story[]>([]);
  const [i, setI] = useState(0);
  const [url, setUrl] = useState<string | null>(null);
  const mine = id === me?.id;
  const name = mine ? 'Your story' : matches.find((m) => m.person.id === id)?.person.name ?? '';

  useEffect(() => { if (id) loadStories(id).then((l) => { setList(l); if (!l.length) router.back(); }); }, [id]);
  useEffect(() => { setUrl(null); if (list[i]) storyUrl(list[i].media_path).then(setUrl); }, [list, i]);

  const st = list[i];
  const next = () => (i + 1 < list.length ? setI(i + 1) : router.back());
  const prev = () => setI(Math.max(0, i - 1));

  function remove() {
    if (!st) return;
    Alert.alert('Delete this story?', undefined, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
        await deleteStory(st);
        const l = list.filter((x) => x.id !== st.id);
        if (!l.length) return router.back();
        setList(l); setI(Math.min(i, l.length - 1));
      } },
    ]);
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      {url ? <Image source={{ uri: url }} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} contentFit="cover" /> : null}
      <View style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, flexDirection: 'row' }}>
        <Pressable style={{ flex: 1 }} onPress={prev} accessibilityLabel="Previous" />
        <Pressable style={{ flex: 2 }} onPress={next} accessibilityLabel="Next" />
      </View>
      <SafeAreaView pointerEvents="box-none" style={{ flex: 1, justifyContent: 'space-between' }}>
        <View pointerEvents="box-none" style={{ padding: 14 }}>
          <View style={{ flexDirection: 'row', gap: 4, marginBottom: 12 }}>
            {list.map((x, n) => <View key={x.id} style={{ flex: 1, height: 3, borderRadius: 2, backgroundColor: n <= i ? '#fff' : 'rgba(255,255,255,0.35)' }} />)}
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Text style={{ color: '#fff', fontWeight: '800', fontSize: 17, flex: 1 }}>{name}{st ? `  ·  ${timeAgo(st.created_at)}` : ''}</Text>
            {mine ? <Pressable onPress={remove} hitSlop={10} accessibilityRole="button" accessibilityLabel="Delete story" style={{ marginRight: 16 }}><Ionicons name="trash-outline" size={24} color="#fff" /></Pressable> : null}
            <Pressable onPress={() => router.back()} hitSlop={10} accessibilityRole="button" accessibilityLabel="Close"><Ionicons name="close" size={30} color="#fff" /></Pressable>
          </View>
        </View>
        {st?.caption ? (
          <View pointerEvents="none" style={{ margin: 16, padding: 14, borderRadius: 18, backgroundColor: 'rgba(0,0,0,0.5)' }}>
            <Text style={{ color: '#fff', fontSize: 17, fontWeight: '600' }}>{st.caption}</Text>
          </View>
        ) : null}
      </SafeAreaView>
    </View>
  );
}
