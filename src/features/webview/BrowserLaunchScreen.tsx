import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Text } from '../../components/Typography';
import { AppIcon } from '../../components/AppIcon';
import { FocusLogo } from '../../components/FocusLogo';
import { Icon } from '../../components/Icon';
import type { SocialAppId } from '../../types/app';

/** `blocked`: the app is closed for now, so the screen says why and leads back. `post`: Post mode, which opens the real app for a few minutes so the person can post there. */
export function BrowserLaunchScreen({ name, onOpen, onOpenLink, onLeave, post, blocked }: {
  name: string; onOpen?: () => void; onOpenLink?: () => void; onLeave: () => void; blocked?: { appId: SocialAppId; title: string; note: string };
  post?: { minutes: number; choices: readonly number[]; onMinutes: (minutes: number) => void; left: number; busy: boolean; onPress: () => void };
}) {
  const { t } = useTranslation();
  // On a short phone every button should show without scrolling.
  const short = useWindowDimensions().height < 740;
  return <View style={styles.screen}>
    <Pressable accessibilityRole="button" accessibilityLabel={t('browser.leave')} onPress={onLeave} style={styles.back}>
      <Ionicons name="chevron-back" size={24} color="#FFFFFF" />
    </Pressable>
    <ScrollView contentContainerStyle={[styles.content, short && styles.contentShort]}>
      {blocked ? <View style={[styles.hero, styles.heroBlocked]}>
        <View>
          <AppIcon appId={blocked.appId} size={short ? 64 : 76} />
          <View style={styles.lock}><Icon name="lock" size={16} color="#32223F" strokeWidth={2.4} /></View>
        </View>
        <View style={styles.blockedText}>
          <Text accessibilityRole="header" style={styles.title}>{blocked.title}</Text>
          <Text style={styles.note}>{blocked.note}</Text>
        </View>
      </View> : <View style={[styles.hero, short && styles.heroShort]}>
        <FocusLogo size={short ? 48 : 56} />
        <Text accessibilityRole="header" style={styles.title}>{t('browser.launchTitle', { name })}</Text>
      </View>}
      <View style={styles.actions}>
        {onOpenLink ? <Pressable accessibilityRole="button" onPress={onOpenLink} style={({ pressed }) => [styles.button, styles.secondary, pressed && styles.pressed]}>
          <Ionicons name="link-outline" size={18} color="#D8D1E1" /><Text style={styles.secondaryText}>{t('browser.openLink')}</Text>
        </Pressable> : null}
        {onOpen ? <Pressable accessibilityRole="button" onPress={onOpen} style={({ pressed }) => [styles.button, styles.primary, pressed && styles.pressed]}>
          <Text style={styles.primaryText}>{t('browser.openApp', { name })}</Text><Ionicons name="arrow-forward" size={18} color="#32223F" />
        </Pressable> : null}
        {blocked ? <Pressable accessibilityRole="button" onPress={onLeave} style={({ pressed }) => [styles.button, styles.primary, pressed && styles.pressed]}>
          <Text style={styles.primaryText}>{t('browser.leave')}</Text>
        </Pressable> : null}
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
            <Ionicons name="add-circle-outline" size={18} color="#E0D9E7" /><Text style={styles.secondaryText}>{t('browser.postMode', { name, minutes: post.minutes })}</Text>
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
  content: { flexGrow: 1, paddingHorizontal: 28, paddingTop: 64, paddingBottom: 40, justifyContent: 'space-between', gap: 40 },
  contentShort: { paddingTop: 0, paddingBottom: 12, gap: 20 },
  hero: { alignItems: 'center', gap: 12 },
  heroShort: { gap: 10 },
  heroBlocked: { flexGrow: 1, justifyContent: 'center', gap: 22 },
  lock: { position: 'absolute', right: -8, bottom: -8, width: 32, height: 32, borderRadius: 16, borderWidth: 3, borderColor: '#302538', backgroundColor: '#D7C3EA', alignItems: 'center', justifyContent: 'center' },
  blockedText: { gap: 6 },
  note: { color: '#D8D1E1', fontSize: 14, lineHeight: 20, textAlign: 'center' },
  title: { color: '#FFFFFF', fontSize: 18, lineHeight: 23, fontWeight: '700', textAlign: 'center' },
  actions: { alignSelf: 'center', width: '100%', maxWidth: 300, gap: 10 },
  button: { minHeight: 48, paddingVertical: 11, paddingHorizontal: 18, borderRadius: 24, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  secondary: { backgroundColor: '#403B46', borderWidth: 1, borderColor: '#81738C' },
  primary: { backgroundColor: '#D7C3EA', borderWidth: 1, borderColor: '#EEE3F8' },
  secondaryText: { color: '#E0D9E7', fontSize: 15, fontWeight: '500', textAlign: 'center' },
  primaryText: { color: '#32223F', fontSize: 15, fontWeight: '600', textAlign: 'center' },
  pressed: { opacity: 0.75 },
  ghost: { backgroundColor: 'transparent' },
  disabled: { opacity: 0.45 },
  post: { gap: 6, marginTop: 6 },
  chips: { flexDirection: 'row', gap: 6 },
  chip: { flex: 1, minHeight: 34, borderRadius: 17, borderWidth: 1, borderColor: '#5B5065', alignItems: 'center', justifyContent: 'center' },
  chipOn: { backgroundColor: '#4A4054', borderColor: '#D7C3EA' },
  chipText: { color: '#B5ACBD', fontSize: 13, fontWeight: '500' },
  chipTextOn: { color: '#FFFFFF', fontWeight: '700' },
  postNote: { color: '#B5ACBD', fontSize: 12, lineHeight: 17, textAlign: 'center' },
});
