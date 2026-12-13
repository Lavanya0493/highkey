import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from '../components/Text';
import { s } from '../components/ui';
import { C } from '../lib/theme';

// Short guides written for Highkey. Keep them practical and kind. Add new ones at the top.
const GUIDES: { title: string; tag: string; body: string[] }[] = [
  { tag: 'Safety', title: 'Your first date, the safe way', body: [
    'Meet somewhere public and busy, like a pub, café or event. Not at someone\'s home.',
    'Get there and home your own way, so you can leave whenever you like.',
    'Tell a friend where you\'ll be. The Date check-in on the You tab does this in two taps.',
    'Keep an eye on your drink, and keep your phone charged.',
    'If something feels off, it\'s okay to leave. You don\'t owe anyone an explanation.',
  ] },
  { tag: 'Safety', title: 'Spotting a fake profile or scam', body: [
    'They ask for money, gift cards, crypto or "an investment". Always a scam. Report them.',
    'They want to move to another app straight away, before you\'ve met.',
    'Photos look like a model shoot, or they always have a reason not to video call.',
    'Look for the ✓. Verified people have shown us a real selfie.',
    'Report anyone who worries you. A real person on our team checks every report.',
  ] },
  { tag: 'Dating', title: 'Opening lines that actually work', body: [
    'Mention something real from their profile: a prompt, an interest, or an event you\'re both going to.',
    'Ask an easy, fun question rather than "hey" or a compliment on their looks.',
    'Keep it short. One or two lines is plenty.',
    'In a new chat, Highkey suggests openers from their profile. Tap one to use it.',
  ] },
  { tag: 'Dating', title: 'Shy? Events make it easier', body: [
    'Pick something you\'d enjoy anyway, like trivia, a gig or a market, so the date isn\'t the only thing happening.',
    'Bring a friend: invite a match to an event you\'re already going to with your mates.',
    'Activities give you something to talk about, so there\'s less pressure to fill silences.',
    'A quick coffee or a short walk is a perfectly good first date.',
  ] },
  { tag: 'Melbourne', title: 'Easy first date ideas around Melbourne', body: [
    'Pub trivia on a weeknight: low pressure, and you find out if you\'re a good team.',
    'A walk along the Yarra or around a city park, with coffee to go.',
    'A weekend market: food, wandering, and plenty to talk about.',
    'Free events: check the Free filter on the Events tab.',
  ] },
  { tag: 'Respect', title: 'Consent and kindness', body: [
    'Ask before you assume, whether that\'s a hug, a kiss, or a second drink.',
    '"No", "not sure" and silence all mean no.',
    'If you\'re not interested, a short kind message is better than disappearing.',
    'Sexual harassment and unwanted explicit messages get people removed from Highkey.',
  ] },
];

const HELP = [
  { label: 'Emergency: 000', url: 'tel:000' },
  { label: '1800RESPECT (sexual, domestic or family violence)', url: 'tel:1800737732' },
  { label: 'Lifeline: 13 11 14', url: 'tel:131114' },
  { label: 'Scamwatch: report a scam', url: 'https://www.scamwatch.gov.au' },
];

export default function Tips() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <SafeAreaView style={s.screen}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
        <Pressable onPress={() => router.back()} hitSlop={12} accessibilityRole="button" accessibilityLabel="Close" style={{ alignSelf: 'flex-start', marginBottom: 10 }}>
          <Ionicons name="close" size={28} color={C.muted} />
        </Pressable>
        <Text style={s.big}>Dating tips</Text>
        <Text style={s.sub}>Short guides for meeting people safely and having a good time.</Text>

        {GUIDES.map((g, i) => (
          <Pressable key={g.title} onPress={() => setOpen(open === i ? null : i)} accessibilityRole="button" accessibilityState={{ expanded: open === i }}
            style={[s.card, { padding: 18, marginBottom: 12 }]}>
            <Text style={{ color: C.purple, fontWeight: '800', fontSize: 12.5, letterSpacing: 0.8, textTransform: 'uppercase' }}>{g.tag}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
              <Text style={{ flex: 1, fontSize: 18, fontWeight: '800', color: C.ink }}>{g.title}</Text>
              <Ionicons name={open === i ? 'chevron-up' : 'chevron-down'} size={20} color={C.muted} />
            </View>
            {open === i ? g.body.map((b) => (
              <View key={b} style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                <Text style={{ color: C.pink, fontWeight: '800' }}>•</Text>
                <Text style={{ flex: 1, color: C.ink, lineHeight: 22 }}>{b}</Text>
              </View>
            )) : null}
          </Pressable>
        ))}

        <Text style={s.label}>Need help?</Text>
        {HELP.map((h) => (
          <Text key={h.url} onPress={() => Linking.openURL(h.url)} accessibilityRole="link" style={{ color: C.purple, fontWeight: '700', paddingVertical: 10 }}>{h.label}</Text>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}
