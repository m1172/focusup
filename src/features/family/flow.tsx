import { useRef } from 'react';
import { Pressable, TextInput, useWindowDimensions, View, type TextInputInstance } from 'react-native';
import Animated, { Easing, FadeInDown, ZoomIn, useReducedMotion } from 'react-native-reanimated';
import { Text } from '../../components/Typography';
import { AppIcon } from '../../components/AppIcon';
import { Icon, type IconName } from '../../components/Icon';
import { StepTitle } from '../onboarding/components';
import type { SocialAppId } from '../../types/app';
import { useAppTheme } from '../../theme';

/** Look-alike characters (0/O, 1/I/L) are never used in pairing codes. */
const CODE_CHARS = /[^A-HJKMNP-Z2-9]/g;
export const CODE_LENGTH = 8;
/** The child's side has four short steps; the fourth (allow blocking) is on the supervised screen. */
export const CHILD_STEPS = 4;
/** The parent's side: the birthday, then the code. */
export const PARENT_STEPS = 2;
export const cleanCode = (value: string) => value.toUpperCase().replace(CODE_CHARS, '').slice(0, CODE_LENGTH);
/** ABCDEFGH → ABCD-EFGH, the way the parent's phone shows it. */
export const showCode = (clean: string) => clean.length > 4 ? `${clean.slice(0, 4)}-${clean.slice(4)}` : clean;

type Tone = 'accent' | 'mint' | 'blue' | 'amber';

/** Below this window height the keyboard would cover a field that sits under the big icon. */
const TYPING_ICON_MIN_HEIGHT = 840;
/** Below this one the icon shrinks, and typing steps sit closer to the top, so the text and button stay in view. */
const SHORT_HEIGHT = 740;

/** A big round icon on a soft halo, then the step's title and one short sentence. `typing` steps drop the icon when the keyboard needs the room. */
export function FlowIntro({ icon, tone = 'accent', title, body, typing = false }: { icon: IconName; tone?: Tone; title: string; body?: string; typing?: boolean }) {
  const c = useAppTheme();
  const reducedMotion = useReducedMotion();
  const colors = { accent: [c.soft, c.accent], mint: [c.mintSoft, c.mint], blue: [c.blueSoft, c.blue], amber: [c.amberSoft, c.amber] }[tone];
  const height = useWindowDimensions().height;
  if (typing && height < TYPING_ICON_MIN_HEIGHT) return <View style={{ marginTop: height < SHORT_HEIGHT ? 0 : 18 }}><StepTitle title={title} body={body} delay={80} /></View>;
  const short = height < SHORT_HEIGHT;
  const size = short ? 56 : 88;
  return <View style={{ gap: short ? 12 : 22 }}>
    <Animated.View entering={reducedMotion ? undefined : ZoomIn.duration(420).easing(Easing.out(Easing.back(1.5)))} style={{ marginTop: short ? 4 : 18, width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View pointerEvents="none" style={{ position: 'absolute', width: 180, height: 180, borderRadius: 90, backgroundImage: c.lockHalo }} />
      <View style={{ width: size, height: size, borderRadius: short ? 19 : 30, alignItems: 'center', justifyContent: 'center', backgroundColor: colors[1], backgroundImage: tone === 'accent' ? c.grad : undefined, boxShadow: c.sh }}>
        <Icon name={icon} size={short ? 28 : 42} color="#FFFFFF" strokeWidth={2.1} />
      </View>
    </Animated.View>
    <StepTitle title={title} body={body} delay={80} />
  </View>;
}

/** One row per point, each with its own icon, so a short list reads at a glance. */
export function PointList({ points, delay = 200 }: { points: { icon: IconName; text: string; tone?: Tone }[]; delay?: number }) {
  const c = useAppTheme();
  const reducedMotion = useReducedMotion();
  return <View style={{ gap: 10 }}>
    {points.map((point, index) => {
      const [bg, fg] = { accent: [c.soft, c.accent], mint: [c.mintSoft, c.mintInk], blue: [c.blueSoft, c.blue], amber: [c.amberSoft, c.amber] }[point.tone ?? 'accent'];
      return <Animated.View key={point.text} entering={reducedMotion ? undefined : FadeInDown.delay(delay + index * 90).duration(420).easing(Easing.out(Easing.cubic))}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: 20, backgroundColor: c.card, boxShadow: c.sh }}>
        <View style={{ width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: bg }}><Icon name={point.icon} size={21} color={fg} strokeWidth={2.2} /></View>
        <Text style={{ flex: 1, color: c.text, fontSize: 15, lineHeight: 21, fontWeight: '600' }}>{point.text}</Text>
      </Animated.View>;
    })}
  </View>;
}

/** Eight boxes (4 + 4) over a hidden text field: easy to read back and to fix a wrong letter. */
export function CodeInput({ value, onChange, label, invalid = false }: { value: string; onChange: (value: string) => void; label: string; invalid?: boolean }) {
  const c = useAppTheme();
  const input = useRef<TextInputInstance>(null);
  const box = (index: number) => {
    const char = value[index] ?? '';
    const current = index === Math.min(value.length, CODE_LENGTH - 1);
    return <View key={index} style={{ flex: 1, maxWidth: 44, aspectRatio: 0.78, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: c.card, borderWidth: 2,
      borderColor: invalid ? c.red : current ? c.accent : char ? c.line : 'transparent', boxShadow: c.sh }}>
      <Text style={{ color: c.text, fontSize: 24, fontWeight: '800' }}>{char}</Text>
    </View>;
  };
  return <Pressable accessibilityLabel={label} accessibilityValue={{ text: value.split('').join(' ') }} onPress={() => input.current?.focus()} style={{ gap: 10 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
      {[0, 1, 2, 3].map(box)}
      <View style={{ width: 10, height: 3, borderRadius: 2, backgroundColor: c.off }} />
      {[4, 5, 6, 7].map(box)}
    </View>
    <TextInput ref={input} autoFocus value={value} onChangeText={(text) => onChange(cleanCode(text))} autoCapitalize="characters" autoCorrect={false}
      autoComplete="off" textContentType="none" caretHidden accessibilityLabel={label} style={{ position: 'absolute', width: 1, height: 1, opacity: 0 }} />
  </Pressable>;
}

/** The apps a step is about, each with a small lock: "these get closed". */
export function LockedApps({ apps }: { apps: SocialAppId[] }) {
  const c = useAppTheme();
  return <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 18 }}>
    {apps.map((app) => <View key={app} style={{ width: 60, height: 60 }}>
      <AppIcon appId={app} size={60} />
      <View style={{ position: 'absolute', right: -6, bottom: -6, width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: c.text, borderWidth: 2, borderColor: c.bg }}>
        <Icon name="lock" size={13} color={c.bg} strokeWidth={2.6} />
      </View>
    </View>)}
  </View>;
}
