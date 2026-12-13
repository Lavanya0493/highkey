import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, ScrollView, View } from 'react-native';
import type { PurchasesPackage } from 'react-native-purchases';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from '../components/Text';
import { Button, s } from '../components/ui';
import { PRIVACY_URL, TERMS_URL } from '../lib/config';
import { buy, getPremiumPackages, purchasesReady, purchasesUnavailableReason, restore } from '../lib/purchases';
import { useStore } from '../lib/store';
import { C, GRAD2 } from '../lib/theme';

// Only list things the app really does. Keep in step with supabase/06_premium.sql.
const PERKS: { icon: keyof typeof Ionicons.glyphMap; title: string; free: string }[] = [
  { icon: 'eye-outline', title: 'See who likes you', free: 'Free: you only see how many' },
  { icon: 'rose-outline', title: '3 roses a week', free: 'Free: 1 a week' },
];

const PERIOD: Record<string, string> = { MONTHLY: 'month', THREE_MONTH: '3 months', SIX_MONTH: '6 months', ANNUAL: 'year', WEEKLY: 'week' };

export default function Premium() {
  const { premium, me, refresh } = useStore();
  const [pkgs, setPkgs] = useState<PurchasesPackage[]>([]);
  const [selected, setSelected] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getPremiumPackages()
      .then((p) => { setPkgs(p); setSelected(Math.max(0, p.findIndex((x) => x.packageType === 'MONTHLY'))); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  // RevenueCat tells our database through the webhook. Give it a moment, then reload.
  async function afterUnlock() {
    for (let i = 0; i < 6; i++) { await new Promise((r) => setTimeout(r, 1500)); await refresh().catch(() => {}); }
  }

  async function subscribe() {
    const pkg = pkgs[selected];
    if (!pkg) return Alert.alert('Not available yet', purchasesUnavailableReason());
    setBusy(true);
    try {
      const ok = await buy(pkg);
      if (ok) { Alert.alert('Welcome to Highkey Premium', 'Your perks are switching on now.'); await afterUnlock(); router.back(); }
    } catch (e: any) {
      if (!e?.userCancelled) Alert.alert('Purchase did not go through', e?.message ?? 'Please try again.');
    } finally { setBusy(false); }
  }

  async function doRestore() {
    if (!purchasesReady()) return Alert.alert('Not available', purchasesUnavailableReason());
    setBusy(true);
    try {
      const ok = await restore();
      Alert.alert(ok ? 'Premium restored' : 'No subscription found', ok ? undefined : 'If you subscribed with a different Apple ID, sign in to the App Store with that one.');
      if (ok) { await afterUnlock(); router.back(); }
    } catch (e: any) { Alert.alert('Could not restore', e?.message ?? 'Please try again.'); }
    finally { setBusy(false); }
  }

  const pkg = pkgs[selected];

  return (
    <SafeAreaView style={s.screen}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
        <Pressable onPress={() => router.back()} hitSlop={12} accessibilityRole="button" accessibilityLabel="Close" style={{ alignSelf: 'flex-start' }}>
          <Ionicons name="close" size={28} color={C.muted} />
        </Pressable>

        <LinearGradient colors={GRAD2} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
          style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6, marginTop: 14 }}>
          <Ionicons name="sparkles" size={14} color="#fff" />
          <Text style={{ color: '#fff', fontWeight: '800', fontSize: 13, letterSpacing: 0.4 }}>Highkey Premium</Text>
        </LinearGradient>

        <Text style={[s.big, { marginTop: 14 }]}>Know who's keen before you go</Text>
        <Text style={s.sub}>Everything in the free app, plus:</Text>

        <View style={[s.card, { padding: 18, borderWidth: 2, borderColor: C.purple, gap: 16, marginBottom: 8 }]}>
          {PERKS.map((p) => (
            <View key={p.title} style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: '#EFE9FF', alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name={p.icon} size={22} color={C.purple} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 16, fontWeight: '800', color: C.ink }}>{p.title}</Text>
                <Text style={[s.hint, { marginTop: 1 }]}>{p.free}</Text>
              </View>
              <Ionicons name="checkmark-circle" size={22} color={C.purple} />
            </View>
          ))}
        </View>

        {premium ? (
          <View style={[s.card, { padding: 18, marginVertical: 12, alignItems: 'center' }]}>
            <Text style={{ fontSize: 18, fontWeight: '800', color: C.ink }}>You're Premium</Text>
            <Text style={[s.hint, { marginTop: 4 }]}>
              Active until {new Date(me!.premium_until!).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' })}
            </Text>
            <Text style={[s.hint, { marginTop: 8, textAlign: 'center' }]}>Manage or cancel in Settings, then your name, then Subscriptions.</Text>
          </View>
        ) : loading ? (
          <ActivityIndicator color={C.purple} style={{ marginVertical: 20 }} />
        ) : pkgs.length === 0 ? (
          <Text style={[s.sub, { textAlign: 'center', marginVertical: 16 }]}>{purchasesUnavailableReason()}</Text>
        ) : (
          <View style={{ gap: 10, marginVertical: 12 }}>
            {pkgs.map((p, i) => (
              <Pressable key={p.identifier} onPress={() => setSelected(i)} accessibilityRole="radio" accessibilityState={{ selected: i === selected }}
                style={[s.card, { padding: 16, flexDirection: 'row', alignItems: 'center', borderWidth: 2, borderColor: i === selected ? C.purple : C.line }]}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 17, fontWeight: '700', color: C.ink }}>{p.product.title || 'Highkey Premium'}</Text>
                  <Text style={{ color: C.muted }}>{p.product.priceString} / {PERIOD[p.packageType] ?? 'period'}</Text>
                </View>
                <Ionicons name={i === selected ? 'radio-button-on' : 'radio-button-off'} size={24} color={i === selected ? C.purple : C.line} />
              </Pressable>
            ))}
          </View>
        )}

        {!premium ? (
          <Button kind="purple" onPress={subscribe} loading={busy} disabled={!pkg}
            title={pkg ? `Continue · ${pkg.product.priceString} / ${PERIOD[pkg.packageType] ?? 'period'}` : 'Continue'} />
        ) : null}
        <Button title="Restore purchases" kind="ghost" onPress={doRestore} style={{ marginTop: 10 }} />

        <Text style={[s.hint, { textAlign: 'center', marginTop: 16 }]}>
          Payment is charged to your Apple ID when you confirm. The subscription renews automatically at the same price
          unless you cancel at least 24 hours before the end of the current period. Manage or cancel any time in
          Settings, then your name, then Subscriptions.{'\n\n'}
          <Text style={{ color: C.purple, fontWeight: '700' }} onPress={() => Linking.openURL(TERMS_URL)} accessibilityRole="link">Terms of use</Text>
          {'   ·   '}
          <Text style={{ color: C.purple, fontWeight: '700' }} onPress={() => Linking.openURL(PRIVACY_URL)} accessibilityRole="link">Privacy policy</Text>
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}
