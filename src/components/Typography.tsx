import { PixelRatio, Platform, Text as NativeText, StyleSheet, type TextProps } from 'react-native';
import { descenderRoom } from './descenderRoom';
import i18n from '../i18n';
import { usesPhoneFont } from '../utils/languages';

/** Use bundled static fonts so weights render consistently on iOS and Android. */
export function Text({ style, ...props }: TextProps) {
  // Tight letter spacing is made for Manrope, and it pulls joined Hindi and Bengali letters apart.
  if (usesPhoneFont(i18n.language)) return <NativeText {...props} style={[style, { letterSpacing: 0 }]} />;
  const resolved = StyleSheet.flatten(style);
  const weight = resolved?.fontWeight;
  const numeric = weight === 'bold' ? 700 : Number(weight ?? 400);
  const face = numeric >= 800 ? 800 : numeric >= 700 ? 700 : numeric >= 600 ? 600 : numeric >= 500 ? 500 : 400;
  const room = Platform.OS === 'android' ? descenderRoom(resolved, PixelRatio.getFontScale()) : null;
  return <NativeText {...props} style={[{ fontFamily: `Manrope-${face}` }, style, { fontWeight: 'normal' }, room]} />;
}
