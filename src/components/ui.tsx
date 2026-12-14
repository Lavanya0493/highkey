import { LinearGradient } from 'expo-linear-gradient';
import { Image } from 'expo-image';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View, type TextInputProps, type ViewStyle } from 'react-native';
import { Text, TextInput } from './Text';
import { C, CARD_SHADOW, colourFor, GRAD, GRAD2 } from '../lib/theme';
import { mediaUrl, type Profile } from '../lib/supabase';

export function Button({ title, onPress, kind = 'primary', loading, disabled, style }: {
  title: string; onPress: () => void; kind?: 'primary' | 'purple' | 'butter' | 'sage' | 'ghost' | 'danger';
  loading?: boolean; disabled?: boolean; style?: ViewStyle;
}) {
  const grad = kind === 'primary' ? GRAD : kind === 'purple' ? GRAD2 : null;
  const bg = kind === 'butter' ? C.butter : kind === 'sage' ? C.sage : '#fff';
  const color = grad ? C.onAccent : kind === 'danger' ? C.danger : C.ink;
  const inner = loading ? <ActivityIndicator color={color} /> : <Text style={[s.btnText, { color }]}>{title}</Text>;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} disabled={disabled || loading}
      style={({ pressed }) => [s.btnWrap, { opacity: disabled ? 0.45 : pressed ? 0.88 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] }, style]}>
      {grad ? (
        <LinearGradient colors={grad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.btn}>{inner}</LinearGradient>
      ) : (
        <View style={[s.btn, { backgroundColor: bg }, kind === 'ghost' || kind === 'danger' ? { borderWidth: 1.5, borderColor: kind === 'danger' ? C.danger : C.line } : CARD_SHADOW]}>{inner}</View>
      )}
    </Pressable>
  );
}

export function Field(props: TextInputProps & { label: string }) {
  const { label, style, ...rest } = props;
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={s.label}>{label}</Text>
      <TextInput placeholderTextColor={C.placeholder} style={[s.input, rest.multiline && { minHeight: 90, textAlignVertical: 'top' }, style]} {...rest} />
    </View>
  );
}

// A row of tappable choices (used instead of dropdowns)
export function Choice({ label, options, value, onChange, allowNone }: {
  label: string; options: string[]; value: string | null; onChange: (v: string | null) => void; allowNone?: boolean;
}) {
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={s.label}>{label}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {options.map((o) => (
          <Pressable key={o} accessibilityRole="button" accessibilityState={{ selected: value === o }}
            onPress={() => onChange(value === o && allowNone ? null : o)}
            style={[s.chip, value === o && s.chipOn]}>
            <Text style={[s.chipText, value === o && { color: '#fff' }]}>{o}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

export function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={onPress} style={[s.chip, on && s.chipOn]}>
      <Text style={[s.chipText, on && { color: '#fff' }]}>{label}</Text>
    </Pressable>
  );
}

export function Heading({ children }: { children: ReactNode }) {
  return <Text style={s.h4}>{children}</Text>;
}

export function Avatar({ person, size = 54 }: { person: Pick<Profile, 'name' | 'photos'>; size?: number }) {
  const first = person.photos?.[0];
  return first ? (
    <Image source={{ uri: mediaUrl(first) }} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: C.line }} contentFit="cover" />
  ) : (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colourFor(person.name), alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontSize: size * 0.4, fontWeight: '800', color: C.ink }}>{(person.name || '?')[0]}</Text>
    </View>
  );
}

// A bottom sheet
export function Sheet({ visible, onClose, children }: { visible: boolean; onClose: () => void; children: ReactNode }) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      {/* Keep the sheet (and its Send buttons) above the keyboard on iPhone */}
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <Pressable style={s.backdrop} onPress={onClose} accessibilityLabel="Close" />
        <View style={s.sheet}>
          <ScrollView keyboardShouldPersistTaps="handled" bounces={false}>{children}</ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function Banner({ text, kind = 'info' }: { text: string; kind?: 'info' | 'error' }) {
  return (
    <View style={[s.banner, kind === 'error' && { backgroundColor: C.dangerSoft }]}>
      <Text style={{ color: kind === 'error' ? C.danger : C.ink, fontSize: 14, fontWeight: '600' }}>{text}</Text>
    </View>
  );
}

export function useBusy() {
  const [busy, setBusy] = useState(false);
  return [busy, setBusy] as const;
}

export const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  pad: { padding: 20 },
  big: { fontSize: 34, fontWeight: '800', color: C.ink, letterSpacing: -1, lineHeight: 38, marginBottom: 10 },
  sub: { fontSize: 16, color: C.muted, lineHeight: 23, marginBottom: 18 },
  hint: { fontSize: 13, color: C.muted, lineHeight: 18 },
  card: { backgroundColor: C.card, borderRadius: 26, ...CARD_SHADOW },
  btnWrap: { borderRadius: 999 },
  btn: { paddingVertical: 15, paddingHorizontal: 20, borderRadius: 999, alignItems: 'center', justifyContent: 'center', minHeight: 52 },
  btnText: { fontSize: 16, fontWeight: '700' },
  label: { fontSize: 12.5, fontWeight: '700', color: C.muted, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 6 },
  input: { backgroundColor: '#fff', borderRadius: 18, paddingHorizontal: 16, paddingVertical: 14, fontSize: 16, color: C.ink, borderWidth: 1.5, borderColor: C.line },
  chip: { paddingHorizontal: 16, paddingVertical: 9, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.9)', borderWidth: 1, borderColor: C.line },
  chipOn: { backgroundColor: C.purple, borderColor: C.purple },
  chipText: { fontSize: 14, fontWeight: '600', color: C.ink },
  h4: { fontSize: 12.5, fontWeight: '800', color: C.muted, textTransform: 'uppercase', letterSpacing: 1, marginTop: 22, marginBottom: 8 },
  backdrop: { flex: 1, backgroundColor: 'rgba(29,16,48,0.45)' },
  sheet: { backgroundColor: C.bg, borderTopLeftRadius: 32, borderTopRightRadius: 32, padding: 22, maxHeight: '82%' },
  banner: { backgroundColor: '#FFEFC2', borderRadius: 16, paddingHorizontal: 14, paddingVertical: 11, marginVertical: 10 },
  empty: { alignItems: 'center', paddingVertical: 36, paddingHorizontal: 10 },
});
