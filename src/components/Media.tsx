import Ionicons from '@expo/vector-icons/Ionicons';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { LinearGradient } from 'expo-linear-gradient';
import { useVideoPlayer, VideoView } from 'expo-video';
import { Pressable, View } from 'react-native';
import { Text } from './Text';
import { mediaUrl } from '../lib/supabase';
import { C, CARD_SHADOW, GRAD } from '../lib/theme';

const fmt = (secs: number) => {
  const t = Math.max(0, Math.round(secs));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
};

// A voice note: play button, progress line and length
export function VoiceNote({ path, title }: { path: string; title?: string }) {
  const player = useAudioPlayer({ uri: mediaUrl(path) });
  const status = useAudioPlayerStatus(player);
  const total = status.duration || 0;
  const pos = status.currentTime || 0;
  const progress = total > 0 ? Math.min(1, pos / total) : 0;

  function toggle() {
    if (status.playing) player.pause();
    else {
      if (status.didJustFinish || (total > 0 && pos >= total - 0.1)) player.seekTo(0);
      player.play();
    }
  }
  return (
    <View style={[{ backgroundColor: '#DCEBFF', borderRadius: 999, padding: 8, flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 6 }, CARD_SHADOW]}>
      <Pressable onPress={toggle} accessibilityRole="button" accessibilityLabel={status.playing ? 'Pause voice note' : 'Play voice note'}>
        <LinearGradient colors={GRAD} style={{ width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name={status.playing ? 'pause' : 'play'} size={22} color="#fff" />
        </LinearGradient>
      </Pressable>
      <View style={{ flex: 1 }}>
        {title ? <Text style={{ fontSize: 12, fontWeight: '700', color: C.muted, marginBottom: 4 }}>{title}</Text> : null}
        <View style={{ height: 6, borderRadius: 3, backgroundColor: 'rgba(29,16,48,0.15)' }}>
          <View style={{ width: `${progress * 100}%`, height: 6, borderRadius: 3, backgroundColor: C.pink }} />
        </View>
      </View>
      <Text style={{ fontSize: 14, fontWeight: '700', color: C.ink, marginRight: 8 }}>{fmt(status.playing ? pos : total)}</Text>
    </View>
  );
}

function VideoInner({ url }: { url: string }) {
  const player = useVideoPlayer(url, (p) => { p.loop = false; });
  return <VideoView player={player} nativeControls contentFit="contain" style={{ width: '100%', height: 400, backgroundColor: '#000', borderRadius: 26, overflow: 'hidden' }} />;
}

export function VideoIntro({ path }: { path: string }) {
  return <View style={{ marginVertical: 6, borderRadius: 26, overflow: 'hidden' }}><VideoInner url={mediaUrl(path)} /></View>;
}
