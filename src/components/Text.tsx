import type { ComponentProps } from 'react';
import { StyleSheet, Text as RNText, TextInput as RNTextInput, type TextStyle } from 'react-native';

// Plus Jakarta Sans only ships one file per weight, so the weight picks the font file.
const FAMILY: Record<string, string> = {
  '400': 'PlusJakartaSans_400Regular', normal: 'PlusJakartaSans_400Regular',
  '500': 'PlusJakartaSans_500Medium',
  '600': 'PlusJakartaSans_600SemiBold',
  '700': 'PlusJakartaSans_700Bold', bold: 'PlusJakartaSans_700Bold',
  '800': 'PlusJakartaSans_800ExtraBold', '900': 'PlusJakartaSans_800ExtraBold',
};

export function fontFor(style: unknown): TextStyle {
  const flat = (StyleSheet.flatten(style as any) ?? {}) as TextStyle;
  const family = FAMILY[String(flat.fontWeight ?? '400')] ?? FAMILY['400'];
  return { ...flat, fontFamily: flat.fontFamily ?? family, fontWeight: undefined };
}

export function Text({ style, ...rest }: ComponentProps<typeof RNText>) {
  return <RNText {...rest} style={fontFor(style)} />;
}

export function TextInput({ style, ...rest }: ComponentProps<typeof RNTextInput>) {
  return <RNTextInput {...rest} style={fontFor(style)} />;
}
