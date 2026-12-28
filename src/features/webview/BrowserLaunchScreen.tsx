import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Text } from '../../components/Typography';
import { FocusLogo } from '../../components/FocusLogo';

/** `post`: Post mode, which opens the real app for a few minutes so the person can post there. */
export function BrowserLaunchScreen({ name, onOpen, onOpenLink, onLeave, post }: {
  name: string; onOpen: () => void; onOpenLink: () => void; onLeave: () => void;
  post?: { minutes: number; choices: readonly number[]; onMinutes: (minutes: number) => void; left: number; busy: boolean; onPress: () => void };
}) {
  const { t } = useTranslation();
  // On a short phone every button should show without scrolling.
  const short = useWindowDimensions().height < 740;
  return <View style={styles.screen}>
    <Pressable accessibilityRole="button" accessibilityLabel={t('browser.leave')} onPress={onLeave} style={styles.back}>
      <Ionicons name="chevron-back" size={26} color="#FFFFFF" />
    </Pressable>
    <ScrollView contentContainerStyle={[styles.content, short && styles.contentShort]}>
      <View style={[styles.hero, short && styles.heroShort]}>
        <FocusLogo size={short ? 60 : 84} />
        <Text accessibilityRole="header" style={styles.title}>{t('browser.launchTitle', { name })}</Text>
        <Text style={styles.body}>{t('browser.launchBody')}</Text>
      </View>
      <View style={styles.actions}>
        <Pressable accessibilityRole="button" onPress={onOpenLink} style={({ pressed }) => [styles.button, styles.secondary, pressed && styles.pressed]}>
          <Ionicons name="link-outline" size={20} color="#D8D1E1" /><Text style={styles.secondaryText}>{t('browser.openLink')}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={onOpen} style={({ pressed }) => [styles.button, styles.primary, pressed && styles.pressed]}>
          <Text style={styles.primaryText}>{t('browser.openApp', { name })}</Text><Ionicons name="arrow-forward" size={20} color="#32223F" />
        </Pressable>
        {post ? <View style={styles.post}>
          {post.left > 0 ? <View accessibilityRole="radiogroup" accessibilityLabel={t('browser.postModeTime')} style={styles.chips}>
            {post.choices.map((value) => <Pressable key={value} accessibilityRole="radio" accessibilityState={{ selected: value === post.minutes }}
              accessibilityLabel={t('browser.postModeChip', { minutes: value })} onPress={() => post.onMinutes(value)} hitSlop={4}
              style={[styles.chip, value === post.minutes && styles.chipOn]}>
              <Text style={[styles.chipText, value === post.minutes && styles.chipTextOn]}>{t('browser.postModeChip', { minutes: value })}</Text>
            </Pressable>)}
          </View> : null}
          <Pressable accessibilityRole="button" accessibilityHint={t('browser.postModeHint', { minutes: post.minutes })} disabled={post.busy || post.left === 0} onPress={post.onPress}
            style={({ pressed }) => [styles.button, styles.ghost, (pressed || post.busy) && styles.pressed, post.left === 0 && styles.disabled]}>
            <Ionicons name="add-circle-outline" size={20} color="#E0D9E7" /><Text style={styles.secondaryText}>{t('browser.postMode', { name, minutes: post.minutes })}</Text>
          </Pressable>
          <Text style={styles.postNote}>{post.left === 0 ? t('browser.postModeNone') : t('browser.postModeLeft', { count: post.left })}</Text>
        </View> : null}
      </View>
    </ScrollView>
  </View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#302538' },
  back: { width: 48, height: 48, marginLeft: 8, alignItems: 'center', justifyContent: 'center' },
  content: { flexGrow: 1, paddingHorizontal: 28, paddingTop: 72, paddingBottom: 48, justifyContent: 'space-between', gap: 60 },
  contentShort: { paddingTop: 0, paddingBottom: 12, gap: 20 },
  hero: { alignItems: 'center', gap: 20 },
  heroShort: { gap: 10 },
  title: { color: '#FFFFFF', fontSize: 24, lineHeight: 32, fontWeight: '800', textAlign: 'center' },
  body: { color: '#B5ACBD', fontSize: 17, lineHeight: 25, textAlign: 'center' },
  actions: { alignSelf: 'center', width: '100%', maxWidth: 300, gap: 12 },
  button: { minHeight: 54, paddingVertical: 14, paddingHorizontal: 20, borderRadius: 30, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  secondary: { backgroundColor: '#403B46', borderWidth: 1, borderColor: '#81738C' },
  primary: { backgroundColor: '#D7C3EA', borderWidth: 1, borderColor: '#EEE3F8' },
  secondaryText: { color: '#E0D9E7', fontSize: 17, fontWeight: '600', textAlign: 'center' },
  primaryText: { color: '#32223F', fontSize: 17, fontWeight: '700', textAlign: 'center' },
  pressed: { opacity: 0.75 },
  ghost: { backgroundColor: 'transparent' },
  disabled: { opacity: 0.45 },
  post: { gap: 6, marginTop: 6 },
  chips: { flexDirection: 'row', gap: 6 },
  chip: { flex: 1, minHeight: 40, borderRadius: 20, borderWidth: 1, borderColor: '#5B5065', alignItems: 'center', justifyContent: 'center' },
  chipOn: { backgroundColor: '#4A4054', borderColor: '#D7C3EA' },
  chipText: { color: '#B5ACBD', fontSize: 14, fontWeight: '600' },
  chipTextOn: { color: '#FFFFFF', fontWeight: '800' },
  postNote: { color: '#B5ACBD', fontSize: 13, lineHeight: 18, textAlign: 'center' },
});
