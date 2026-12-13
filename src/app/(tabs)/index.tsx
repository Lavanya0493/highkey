import { useMemo, useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, Share, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from '../../components/Text';
import { Banner, Button, Chip, Sheet, s } from '../../components/ui';
import { dayLong, dayShort, timeLabel, timeParts } from '../../lib/format';
import { useStore } from '../../lib/store';
import type { EventRow } from '../../lib/supabase';
import { C, CARD_SHADOW, CATEGORY_COLOR, distanceKm, GRAD, SUBURBS } from '../../lib/theme';
import { LinearGradient } from 'expo-linear-gradient';

const FILTERS: [string, string][] = [['near', 'Near me'], ['uni', 'University'], ['music', 'Gigs'], ['local', 'Pubs & locals'], ['fest', 'Festivals & culture'], ['footy', 'Footy & sport'], ['free', 'Free'], ['going', 'I am going'], ['all', 'Everything']];

export default function Events() {
  const { me, session, events, going, matches, rsvp, send, deleteEvent, reportEvent } = useStore();
  const [day, setDay] = useState(-1);
  const [filter, setFilter] = useState(me?.uni ? 'uni' : 'near');
  const [inviteFor, setInviteFor] = useState<EventRow | null>(null);
  const [double, setDouble] = useState(false);

  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() + i); return d; }), []);
  const home = SUBURBS[me?.suburb ?? ''] ?? SUBURBS.Reservoir;

  const list = useMemo(() => {
    let l = events.map((e) => ({ e, km: e.lat != null && e.lng != null ? distanceKm(home, [e.lat, e.lng]) : 99 }));
    if (day >= 0) l = l.filter((x) => x.e.starts.toDateString() === days[day].toDateString());
    if (filter === 'uni') l = l.filter((x) => x.e.uni && (!me?.uni || x.e.uni === me.uni));
    if (filter === 'near') l = l.filter((x) => x.km <= 12);
    if (filter === 'music') l = l.filter((x) => x.e.category === 'Music' || x.e.category === 'Comedy');
    if (filter === 'fest') l = l.filter((x) => ['Festival', 'Culture', 'Markets', 'Arts'].includes(x.e.category));
    if (filter === 'footy') l = l.filter((x) => ['Footy', 'Sport'].includes(x.e.category));
    if (filter === 'local') l = l.filter((x) => x.e.source !== 'ticketmaster' && !x.e.uni);
    if (filter === 'free') l = l.filter((x) => /free/i.test(x.e.price));
    if (filter === 'going') l = l.filter((x) => going.has(x.e.id));
    return l.sort((a, b) => a.e.starts.getTime() - b.e.starts.getTime());
  }, [events, day, filter, going, me?.uni, days, home]);

  async function toggle(e: EventRow) {
    try { await rsvp(e.id, !going.has(e.id)); } catch { Alert.alert('Could not save', 'Please try again.'); }
  }

  async function sendInvite(e: EventRow, matchId: number) {
    setInviteFor(null);
    try { await send(matchId, `[invite:${e.id}] ${e.title} · ${dayLong(e.starts)} ${timeLabel(e.starts)}${double ? ' · Double date: we each bring a friend 👯' : ''}`); Alert.alert('Invite sent'); }
    catch { Alert.alert('Could not send', 'Please try again.'); }
  }

  function more(e: EventRow) {
    if (e.createdBy && e.createdBy === session?.user.id) {
      Alert.alert('Your event', e.title, [
        { text: 'Delete event', style: 'destructive', onPress: () => deleteEvent(e.id).catch(() => Alert.alert('Could not delete', 'Please try again.')) },
        { text: 'Cancel', style: 'cancel' },
      ]);
      return;
    }
    const report = (reason: string) => reportEvent(e.id, reason)
      .then(() => Alert.alert('Thanks for telling us', 'We have hidden this event for you and will check it.'))
      .catch(() => Alert.alert('Could not send', 'Please try again.'));
    Alert.alert('Report this event?', 'Tell us what is wrong.', [
      { text: 'Fake or spam', onPress: () => report('Fake or spam') },
      { text: 'Offensive or unsafe', onPress: () => report('Offensive or unsafe') },
      { text: 'Wrong details', onPress: () => report('Wrong details') },
      { text: 'Cancel', style: 'cancel' },
    ]);
  }

  async function share(e: EventRow) {
    setInviteFor(null);
    await Share.share({ message: `${e.title} · ${dayLong(e.starts)} ${timeLabel(e.starts)} at ${e.venue ?? e.suburb}. Come along? (via Highkey: apps.apple.com/au/app/highkey/id6845814099)` }).catch(() => {});
  }

  return (
    <SafeAreaView style={s.screen} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
        <Text style={{ fontSize: 30, fontWeight: '800', color: C.pink, letterSpacing: -1.2 }}>highkey</Text>
        <Text style={[s.big, { marginTop: 6 }]}>What's on this week</Text>
        <Button title="+ Post an event" kind="butter" onPress={() => router.push('/post-event')} style={{ alignSelf: 'flex-start', marginBottom: 6 }} />

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20, gap: 10, paddingVertical: 8 }}>
          {days.map((d, i) => {
            const on = day === i;
            return (
              <Pressable key={i} onPress={() => setDay(on ? -1 : i)} accessibilityRole="button" accessibilityState={{ selected: on }}>
                <LinearGradient colors={on ? GRAD : ['#ffffffdd', '#ffffffdd']} style={[{ width: 58, paddingVertical: 11, borderRadius: 20, alignItems: 'center' }, !on && CARD_SHADOW]}>
                  <Text style={{ fontSize: 11, fontWeight: '700', textTransform: 'uppercase', color: on ? '#ffffffdd' : C.muted }}>{dayShort(d)}</Text>
                  <Text style={{ fontSize: 22, fontWeight: '800', color: on ? '#fff' : C.ink }}>{d.getDate()}</Text>
                </LinearGradient>
              </Pressable>
            );
          })}
        </ScrollView>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20, marginBottom: 12 }} contentContainerStyle={{ paddingHorizontal: 20, gap: 8, paddingVertical: 4 }}>
          {FILTERS.map(([k, label]) => <Chip key={k} label={label} on={filter === k} onPress={() => setFilter(k)} />)}
        </ScrollView>

        {filter === 'uni' && !me?.uni ? <Banner text="Pick your university in Edit profile to see only your campus." /> : null}
        {!list.length ? (
          <View style={s.empty}><Text style={{ fontWeight: '800', color: C.ink, fontSize: 16 }}>Nothing here yet.</Text><Text style={s.hint}>Try another day or filter.</Text></View>
        ) : null}

        {list.map(({ e, km }) => {
          const on = going.has(e.id);
          const t = timeParts(e.starts);
          return (
            <View key={e.id} style={[s.card, { flexDirection: 'row', overflow: 'hidden', marginBottom: 18 }]}>
              <View style={{ width: 92, backgroundColor: CATEGORY_COLOR[e.category] ?? C.peach, alignItems: 'center', justifyContent: 'center', paddingVertical: 16 }}>
                <Text style={{ fontSize: 12, fontWeight: '700', textTransform: 'uppercase', color: 'rgba(29,16,48,0.7)' }}>{dayShort(e.starts)}</Text>
                <Text style={{ fontSize: 28, fontWeight: '800', color: C.ink }}>{t.t}</Text>
                <Text style={{ fontSize: 12, fontWeight: '700', textTransform: 'uppercase', color: 'rgba(29,16,48,0.7)' }}>{t.ap}</Text>
                <Text style={{ fontSize: 11.5, fontWeight: '800', color: C.ink, marginTop: 8 }}>{km < 1 ? '<1' : Math.round(km)} km</Text>
              </View>
              <View style={{ flex: 1, padding: 16 }}>
                <Text style={{ fontSize: 19, fontWeight: '800', color: C.ink, marginBottom: 4 }}>{e.title}</Text>
                <Text style={{ fontSize: 14, color: C.muted, marginBottom: 8 }}>{[e.venue, e.suburb, e.price].filter(Boolean).join(' · ')}</Text>
                {e.details ? <Text style={{ fontSize: 14, color: C.ink, marginBottom: 8 }} numberOfLines={3}>{e.details}</Text> : null}
                {e.uni ? <View style={{ alignSelf: 'flex-start', backgroundColor: C.butter, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 2, marginBottom: 8 }}><Text style={{ fontSize: 12, fontWeight: '700', color: C.ink }}>{e.uni}</Text></View> : null}
                <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                  <Button title={on ? 'Going ✓' : "I'm in"} kind={on ? 'sage' : 'primary'} onPress={() => toggle(e)} style={{ minWidth: 100 }} />
                  <Button title="Bring someone" onPress={() => setInviteFor(e)} />
                  {e.url ? <Button title={e.source === 'ticketmaster' ? 'Tickets' : 'More info'} kind="ghost" onPress={() => Linking.openURL(e.url!).catch(() => {})} /> : null}
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10 }}>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: C.muted }}>
                    {e.going} going{e.source === 'ticketmaster' ? ' · from Ticketmaster' : e.createdBy === session?.user.id ? ' · posted by you' : ''}
                  </Text>
                  {e.createdBy ? (
                    <Pressable onPress={() => more(e)} hitSlop={12} accessibilityRole="button" accessibilityLabel={e.createdBy === session?.user.id ? 'Delete event' : 'Report event'}>
                      <Text style={{ fontSize: 13, fontWeight: '700', color: C.muted }}>{e.createdBy === session?.user.id ? 'Delete' : 'Report'}</Text>
                    </Pressable>
                  ) : null}
                </View>
              </View>
            </View>
          );
        })}
      </ScrollView>

      <Sheet visible={!!inviteFor} onClose={() => setInviteFor(null)}>
        {inviteFor ? (
          <View>
            <Text style={{ fontSize: 28, fontWeight: '800', color: C.ink, marginBottom: 4 }}>Bring someone</Text>
            <Text style={[s.sub, { marginBottom: 12 }]}>{inviteFor.title} · {dayLong(inviteFor.starts)}</Text>
            <Pressable onPress={() => setDouble(!double)} accessibilityRole="switch" accessibilityState={{ checked: double }}
              style={[s.card, { padding: 14, marginBottom: 14, flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 2, borderColor: double ? C.purple : 'transparent' }]}>
              <Text style={{ fontSize: 26 }}>👯</Text>
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: '800', color: C.ink }}>Make it a double date</Text>
                <Text style={s.hint}>You each bring a friend. Easier and safer for a first meet.</Text>
              </View>
              <Text style={{ fontWeight: '800', color: double ? C.purple : C.muted }}>{double ? 'On' : 'Off'}</Text>
            </Pressable>
            {matches.length ? matches.map((m) => (
              <Pressable key={m.id} onPress={() => sendInvite(inviteFor, m.id)} style={[s.card, { padding: 14, marginBottom: 10 }]}>
                <Text style={{ fontSize: 16, fontWeight: '800', color: C.ink }}>{m.person.name}</Text>
              </Pressable>
            )) : <Banner text="No matches yet. You can still share this event with a friend." />}
            <Button title="Share with a friend" kind="butter" onPress={() => share(inviteFor)} style={{ marginTop: 6 }} />
          </View>
        ) : null}
      </Sheet>
    </SafeAreaView>
  );
}
