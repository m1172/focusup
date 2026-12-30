import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../components/Icon';
import { Text } from '../../components/Typography';
import { useAppTheme } from '../../theme';
import { acceptTyping, phraseMatches, typingProgress } from './turnOffFriction';

/** The sentence with typed letters in green, the first wrong one in red and the next one underlined. */
function TypingTarget({ phrase, input }: { phrase: string; input: string }) {
  const c = useAppTheme();
  const { correct, mistake } = typingProgress(input, phrase);
  const next = phrase.slice(correct, correct + 1);
  return <Text selectable={false} style={{ fontSize: 16, lineHeight: 22, fontWeight: '600', letterSpacing: -0.17, color: c.text3 }}>
    <Text style={{ color: c.mintInk }}>{phrase.slice(0, correct)}</Text>
    {next ? <Text style={mistake ? { color: c.red, backgroundColor: c.redSoft } : { color: c.text, textDecorationLine: 'underline', textDecorationColor: c.accent }}>{next}</Text> : null}
    <Text>{phrase.slice(correct + 1)}</Text>
  </Text>;
}

/**
 * A sentence to type letter by letter: pasting is refused, mistakes show at once, and a bar fills up to the end.
 * Used to turn a protection off and to take a group break.
 */
export function PhraseField({ phrase, value, onChange, onFocusChange }: { phrase: string; value: string; onChange: (value: string) => void; onFocusChange?: (focused: boolean) => void }) {
  const c = useAppTheme();
  const { t } = useTranslation();
  const progress = typingProgress(value, phrase);
  const matches = phraseMatches(value, phrase);
  const hadMistake = useRef(false);
  const [pasteBlocked, setPasteBlocked] = useState(false);
  // Compared on every keystroke, ahead of React state, so fast typing is never mistaken for a paste.
  const typed = useRef(value);
  useEffect(() => { if (!value) typed.current = ''; }, [value]);
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const [focused, setFocused] = useState(false);
  const focus = (next: boolean) => { setFocused(next); onFocusChange?.(next); };
  const onType = (text: string) => {
    const accepted = acceptTyping(typed.current, text);
    if (accepted === null) {
      setPasteBlocked(true);
      onChange(typed.current);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }
    typed.current = accepted;
    if (pasteBlocked) setPasteBlocked(false);
    const next = typingProgress(accepted, phrase);
    if (next.mistake && !hadMistake.current) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    else if (!next.mistake && phraseMatches(accepted, phrase) && !phraseMatches(value, phrase)) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    hadMistake.current = next.mistake;
    onChange(accepted);
  };
  return <Pressable accessibilityRole="button" accessibilityLabel={t('friction.typePhrase')} onPress={() => input.current?.focus()} style={{ gap: 10, padding: 14, borderRadius: 18, borderWidth: 1.5, borderColor: matches ? c.mint : 'transparent', backgroundColor: c.card2 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <Icon name="key" size={14} color={c.text3} strokeWidth={2.4} />
      <Text style={{ flex: 1, color: c.text3, fontSize: 12, fontWeight: '700', letterSpacing: 0.4 }}>{t(focused || value ? 'friction.typePhraseShort' : 'friction.tapToType')}</Text>
      <Text style={{ color: matches ? c.mintInk : progress.mistake ? c.red : c.text3, fontSize: 12, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{t('friction.typed', { done: progress.correct, total: phrase.length })}</Text>
    </View>
    <TypingTarget phrase={phrase} input={value} />
    <View style={{ height: 5, borderRadius: 3, backgroundColor: c.off, overflow: 'hidden' }}>
      <View style={{ width: `${(progress.correct / phrase.length) * 100}%`, height: 5, borderRadius: 3, backgroundColor: progress.mistake ? c.red : c.mint }} />
    </View>
    <TextInput
      ref={input}
      value={value}
      onChangeText={onType}
      onFocus={() => focus(true)}
      onBlur={() => focus(false)}
      multiline
      placeholder={t('friction.phrasePlaceholder')}
      placeholderTextColor={c.text3}
      contextMenuHidden
      autoCorrect={false}
      spellCheck={false}
      autoCapitalize="none"
      autoComplete="off"
      accessibilityLabel={t('friction.typePhrase')}
      style={{ minHeight: 50, paddingHorizontal: 14, paddingVertical: 12, borderRadius: 16, borderWidth: 1.5, borderColor: matches ? c.mint : progress.mistake ? c.red : focused ? c.accent : c.line, backgroundColor: c.card, color: c.text, fontSize: 15, lineHeight: 21, fontFamily: 'Manrope-500', textAlignVertical: 'top' }}
    />
    {pasteBlocked ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <Icon name="info" size={14} color={c.red} strokeWidth={2.4} />
      <Text style={{ flex: 1, color: c.red, fontSize: 12, lineHeight: 17, fontWeight: '600' }}>{t('friction.noPaste')}</Text>
    </View> : null}
  </Pressable>;
}
