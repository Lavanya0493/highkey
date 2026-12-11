import Ionicons from '@expo/vector-icons/Ionicons';
import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder, useAudioRecorderState } from 'expo-audio';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { VideoIntro, VoiceNote } from '../components/Media';
import { Text, TextInput } from '../components/Text';
import { Button, Choice, Field, Heading, Sheet, s } from '../components/ui';
import { isClean, NOT_ALLOWED_MESSAGE } from '../lib/safety';
import { useStore } from '../lib/store';
import { mediaUrl, type Prompt } from '../lib/supabase';
import { C, DRINKS, LOOKING, PROMPTS, SMOKES, SUBURB_LIST, UNIS } from '../lib/theme';

const MAX_SECS = 30;

export default function EditProfile() {
  const { me, saveProfile, upload, removeFiles } = useStore();
  const [name, setName] = useState(me?.name ?? '');
  const [age, setAge] = useState(String(me?.age ?? ''));
  const [suburb, setSuburb] = useState<string | null>(me?.suburb ?? null);
  const [uni, setUni] = useState<string | null>(me?.uni ?? null);
  const [job, setJob] = useState(me?.job ?? '');
  const [height, setHeight] = useState(me?.height_cm ? String(me.height_cm) : '');
  const [languages, setLanguages] = useState(me?.languages ?? '');
  const [looking, setLooking] = useState<string | null>(me?.looking_for ?? null);
  const [drinks, setDrinks] = useState<string | null>(me?.drinks ?? null);
  const [smokes, setSmokes] = useState<string | null>(me?.smokes ?? null);
  const [bio, setBio] = useState(me?.bio ?? '');
  const [interests, setInterests] = useState((me?.interests ?? []).join(', '));
  const [photos, setPhotos] = useState<string[]>(me?.photos ?? []);
  const [voice, setVoice] = useState<string | null>(me?.voice ?? null);
  const [video, setVideo] = useState<string | null>(me?.video ?? null);
  const [prompts, setPrompts] = useState<Prompt[]>(() => {
    const p = [...(me?.prompts ?? [])];
    while (p.length < 3) p.push({ q: PROMPTS[p.length], a: '' });
    return p.slice(0, 3);
  });
  const [pickFor, setPickFor] = useState<number | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const rec = useAudioRecorderState(recorder, 250);

  // Stop automatically at 30 seconds
  useEffect(() => {
    if (rec.isRecording && (rec.durationMillis ?? 0) >= MAX_SECS * 1000) toggleRecording();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rec.durationMillis, rec.isRecording]);

  async function addPhoto() {
    if (photos.length >= 6) return;
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return Alert.alert('Photos access needed', 'Allow access to your photos in Settings to add one.');
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [3, 4], quality: 0.8 });
    if (r.canceled || !r.assets[0]) return;
    setBusy('photo');
    try {
      const path = await upload(r.assets[0].uri, 'photo', 'jpg', 'image/jpeg');
      setPhotos((x) => [...x, path].slice(0, 6));
    } catch (e: any) { Alert.alert('Photo not saved', e?.message ?? 'Please try again.'); }
    finally { setBusy(null); }
  }

  function photoAction(i: number) {
    const remove = () => { const gone = photos[i]; setPhotos((x) => x.filter((_, j) => j !== i)); removeFiles([gone]).catch(() => {}); };
    Alert.alert(`Photo ${i + 1}`, undefined, [
      ...(i > 0 ? [{ text: 'Make it my first photo', onPress: () => setPhotos((x) => [x[i], ...x.filter((_, j) => j !== i)]) }] : []),
      { text: 'Remove', style: 'destructive' as const, onPress: remove },
      { text: 'Cancel', style: 'cancel' as const },
    ]);
  }

  async function toggleRecording() {
    try {
      if (!rec.isRecording) {
        const perm = await requestRecordingPermissionsAsync();
        if (!perm.granted) return Alert.alert('Microphone needed', 'Allow microphone access in Settings to record a voice note.');
        await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
        await recorder.prepareToRecordAsync();
        recorder.record();
        return;
      }
      const duration = rec.durationMillis ?? 0;
      await recorder.stop();
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
      if (!recorder.uri || duration < 1500) return Alert.alert('Too short', 'Record at least a couple of seconds.');
      setBusy('voice');
      const path = await upload(recorder.uri, 'voice', 'm4a', 'audio/mp4');
      const old = voice;
      setVoice(path);
      if (old) removeFiles([old]).catch(() => {});
    } catch (e: any) { Alert.alert('Voice note not saved', e?.message ?? ''); }
    finally { setBusy(null); }
  }

  async function pickVideo(camera: boolean) {
    try {
      const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['videos'], videoMaxDuration: MAX_SECS, allowsEditing: true, videoQuality: ImagePicker.UIImagePickerControllerQualityType.Medium };
      let r: ImagePicker.ImagePickerResult;
      if (camera) {
        const cam = await ImagePicker.requestCameraPermissionsAsync();
        if (!cam.granted) return Alert.alert('Camera access needed', 'Allow camera access in Settings to record a video.');
        r = await ImagePicker.launchCameraAsync(opts);
      } else {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) return Alert.alert('Photos access needed', 'Allow access to your photos and videos in Settings.');
        r = await ImagePicker.launchImageLibraryAsync(opts);
      }
      if (r.canceled || !r.assets[0]) return;
      const a = r.assets[0];
      if ((a.duration ?? 0) > (MAX_SECS + 1) * 1000) return Alert.alert('Video too long', 'Video intros can be up to 30 seconds. Trim it and try again.');
      if ((a.fileSize ?? 0) > 28 * 1024 * 1024) return Alert.alert('Video too big', 'Try a shorter clip.');
      setBusy('video');
      const path = await upload(a.uri, 'video', 'mp4', 'video/mp4');
      const old = video;
      setVideo(path);
      if (old) removeFiles([old]).catch(() => {});
    } catch (e: any) { Alert.alert('Video not saved', e?.message ?? ''); }
    finally { setBusy(null); }
  }

  function addVideo() {
    Alert.alert('Video intro', 'Up to 30 seconds. Say hi and tell people what you are like.', [
      { text: 'Record now', onPress: () => pickVideo(true) },
      { text: 'Choose from library', onPress: () => pickVideo(false) },
      { text: 'Cancel', style: 'cancel' },
    ]);
  }

  async function save() {
    const a = parseInt(age, 10);
    if (!name.trim()) return Alert.alert('Add your name');
    if (!(a >= 18 && a <= 99)) return Alert.alert('You must be 18 or over');
    const cleanPrompts = prompts.filter((p) => p.a.trim()).map((p) => ({ q: p.q, a: p.a.trim() }));
    const interestList = interests.split(',').map((x) => x.trim()).filter(Boolean).slice(0, 8);
    const all = [name, bio, job, languages, interests, ...cleanPrompts.map((p) => p.a)];
    if (!all.every((t) => isClean(t))) return Alert.alert('Not allowed', NOT_ALLOWED_MESSAGE);
    const h = parseInt(height, 10);
    setSaving(true);
    try {
      await saveProfile({
        name: name.trim(), age: a, suburb, uni, job: job.trim() || null,
        height_cm: h >= 120 && h <= 230 ? h : null, languages: languages.trim() || null,
        looking_for: looking, drinks, smokes, bio: bio.trim(), interests: interestList,
        prompts: cleanPrompts, photos, voice, video,
      });
      router.back();
    } catch (e: any) { Alert.alert('Could not save', e?.message ?? 'Please try again.'); }
    finally { setSaving(false); }
  }

  const secs = Math.round((rec.durationMillis ?? 0) / 1000);

  return (
    <SafeAreaView style={s.screen}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={[s.big, { fontSize: 30 }]}>Your profile</Text>
            <Text style={{ color: C.muted, fontWeight: '700' }} onPress={() => router.back()} accessibilityRole="button">Close</Text>
          </View>
          <View style={s.banner}><Text style={{ fontWeight: '600', color: C.ink, fontSize: 14 }}>Add at least 2 photos. Clear, recent, just you in the first one.</Text></View>

          <Heading>Photos (up to 6)</Heading>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {Array.from({ length: 6 }, (_, i) => {
              const u = photos[i];
              return (
                <Pressable key={i} onPress={() => (u ? photoAction(i) : addPhoto())} accessibilityRole="button" accessibilityLabel={u ? `Photo ${i + 1}` : 'Add a photo'}
                  style={{ width: '31%', aspectRatio: 3 / 4, borderRadius: 18, overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.7)', borderWidth: u ? 0 : 2, borderStyle: 'dashed', borderColor: C.line, alignItems: 'center', justifyContent: 'center' }}>
                  {u ? <Image source={{ uri: mediaUrl(u) }} style={{ width: '100%', height: '100%' }} contentFit="cover" />
                    : busy === 'photo' && i === photos.length ? <ActivityIndicator color={C.pink} /> : <Text style={{ fontSize: 28, color: C.muted }}>+</Text>}
                </Pressable>
              );
            })}
          </View>

          <Heading>Voice note (up to 30 seconds)</Heading>
          {voice && !rec.isRecording ? <VoiceNote path={voice} /> : null}
          <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center', marginTop: 4 }}>
            <Pressable onPress={toggleRecording} disabled={busy === 'voice'} accessibilityRole="button"
              style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: rec.isRecording ? C.danger : C.sage, borderRadius: 999, paddingHorizontal: 18, paddingVertical: 12 }}>
              {busy === 'voice' ? <ActivityIndicator color={C.ink} /> : <Ionicons name={rec.isRecording ? 'stop' : 'mic'} size={18} color={rec.isRecording ? '#fff' : C.ink} />}
              <Text style={{ color: rec.isRecording ? '#fff' : C.ink, fontWeight: '800' }}>{rec.isRecording ? `Stop  ${secs}s` : voice ? 'Record again' : 'Record'}</Text>
            </Pressable>
            {voice && !rec.isRecording ? <Text style={{ color: C.danger, fontWeight: '700' }} accessibilityRole="button" onPress={() => { const old = voice; setVoice(null); removeFiles([old]).catch(() => {}); }}>Remove</Text> : null}
          </View>

          <Heading>Video intro (up to 30 seconds)</Heading>
          {video ? <VideoIntro path={video} /> : null}
          <Button title={video ? 'Replace video' : 'Add a video'} kind="sage" onPress={addVideo} loading={busy === 'video'} style={{ marginTop: 6 }} />
          {video ? <Text style={{ color: C.danger, fontWeight: '700', marginTop: 10 }} accessibilityRole="button" onPress={() => { const old = video; setVideo(null); removeFiles([old]).catch(() => {}); }}>Remove video</Text> : null}

          <Heading>The basics</Heading>
          <Field label="First name" value={name} onChangeText={setName} maxLength={40} />
          <Field label="Age" value={age} onChangeText={setAge} keyboardType="number-pad" maxLength={2} />
          <Choice label="Suburb" options={SUBURB_LIST} value={suburb} onChange={setSuburb} />
          <Choice label="University" options={UNIS} value={uni} onChange={setUni} allowNone />
          <Field label="Job" value={job} onChangeText={setJob} maxLength={60} placeholder="e.g. Nurse" />
          <Field label="Height (cm)" value={height} onChangeText={setHeight} keyboardType="number-pad" maxLength={3} />
          <Field label="Languages" value={languages} onChangeText={setLanguages} maxLength={60} placeholder="English, Tamil" />
          <Choice label="Looking for" options={LOOKING} value={looking} onChange={setLooking} allowNone />
          <Choice label="Drinks" options={DRINKS} value={drinks} onChange={setDrinks} allowNone />
          <Choice label="Smokes" options={SMOKES} value={smokes} onChange={setSmokes} allowNone />

          <Heading>About you</Heading>
          <Field label="Bio" value={bio} onChangeText={setBio} multiline maxLength={300} placeholder="A line or two about you" />
          <Field label="Interests (comma separated)" value={interests} onChangeText={setInterests} placeholder="trivia, hiking, cooking" />

          <Heading>Prompts</Heading>
          {prompts.map((p, i) => (
            <View key={i} style={{ marginBottom: 12 }}>
              <Pressable onPress={() => setPickFor(i)} accessibilityRole="button" style={[s.input, { marginBottom: 6, flexDirection: 'row', justifyContent: 'space-between' }]}>
                <Text style={{ fontWeight: '700', color: C.ink }}>{p.q}</Text><Text style={{ color: C.purple, fontWeight: '700' }}>Change</Text>
              </Pressable>
              <TextInput value={p.a} onChangeText={(t) => setPrompts((x) => x.map((y, j) => (j === i ? { ...y, a: t } : y)))} placeholder="Your answer" placeholderTextColor={C.placeholder} multiline maxLength={160} style={[s.input, { minHeight: 64, textAlignVertical: 'top' }]} />
            </View>
          ))}

          <Button title="Save profile" onPress={save} loading={saving} style={{ marginTop: 10 }} />
        </ScrollView>
      </KeyboardAvoidingView>

      <Sheet visible={pickFor !== null} onClose={() => setPickFor(null)}>
        <Text style={{ fontSize: 24, fontWeight: '800', color: C.ink, marginBottom: 12 }}>Pick a prompt</Text>
        {PROMPTS.map((q) => (
          <Pressable key={q} onPress={() => { setPrompts((x) => x.map((y, j) => (j === pickFor ? { ...y, q } : y))); setPickFor(null); }} style={[s.card, { padding: 14, marginBottom: 10 }]}>
            <Text style={{ fontWeight: '700', color: C.ink }}>{q}</Text>
          </Pressable>
        ))}
      </Sheet>
    </SafeAreaView>
  );
}
