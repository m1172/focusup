import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Icon, type IconName } from '../../components/Icon';
import { Text } from '../../components/Typography';
import { HeroCard, IconTile, ListCard, ProBadge, Sheet, SheetActions, Toggle } from '../../components/ui';
import { canUseFeature } from '../../services/subscription/subscriptionService';
import type { PaywallSource } from '../../services/subscription/types';
import { filterFeature, proFiltersFor } from '../../services/blockers/filterAccess';
import { useAppStore } from '../../store/appStore';
import { useWellbeingStore } from '../../store/wellbeingStore';
import { useAppTheme } from '../../theme';
import type { CleanPlatform } from '../../types/social';
import { formatDuration } from '../../utils/formatDuration';
import { SESSION_LIMIT_OPTIONS } from '../protection/sessionLimit';
import { CelebrationBurst } from '../protection/FrictionControls';

const ICONS: Record<string, IconName> = {
  searchPosts: 'search', comments: 'comment', videoPosts: 'reels', favoritesFeed: 'sparkle', savedPosts: 'layers', reposts: 'arrowRight', aiPosts: 'sparkles',
  searchOnly: 'search', feedAutoplay: 'run', messagesOnly: 'mail', search: 'search',
};
/** Filters that read labels or layouts Instagram changes often. */
const BETA = ['videoPosts', 'favoritesFeed', 'reposts', 'aiPosts'];

type Props = {
  appId: CleanPlatform; name: string;
  /** Reels, Shorts or For You: blocked for everyone. */
  shortVideoName: string;
  isPro: boolean; locked: boolean; lockedOn: (filter: string) => boolean;
  bursts: Record<string, number>;
  onLockedPress: () => void; onEnable: (filter: string) => void; onRequestTurnOff: (filter: string) => void;
};

/** One app's Pro filters. Without Pro the card says what Pro adds, and every row opens the offer. */
export function ProFiltersCard({ appId, name, shortVideoName, isPro, locked, lockedOn, bursts, onLockedPress, onEnable, onRequestTurnOff }: Props) {
  const c = useAppTheme();
  const { t } = useTranslation();
  const locale = useAppStore((state) => state.selectedLanguage);
  const filters = useAppStore((state) => state.apps[appId].filters);
  const sessionLimit = useWellbeingStore((state) => state.sessionLimits[appId] ?? null);
  const setSessionLimit = useWellbeingStore((state) => state.setSessionLimit);
  const [offer, setOffer] = useState<{ title: string; hint: string } | null>(null);
  const [sessionOpen, setSessionOpen] = useState(false);
  const source: PaywallSource = `${appId}_filters`;
  const openPro = () => router.push({ pathname: '/pro', params: { source } });
  const sessionAllowed = canUseFeature(isPro, 'sessionLimit');
  const sleepAllowed = canUseFeature(isPro, 'sleepTimer');
  const sessionText = { title: t('proFilters.session.title'), hint: t('proFilters.session.hint', { name }) };
  const row = { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 12, minHeight: 56, paddingVertical: 8 };
  const label = (title: string, hint: string, badge?: string) => <View style={{ flex: 1, minWidth: 0 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Text style={{ flexShrink: 1, color: c.text, fontSize: 15, lineHeight: 21, fontWeight: '600' }}>{title}</Text>
      {badge ? <Text style={{ color: c.text2, fontSize: 11, lineHeight: 15, fontWeight: '600' }}>{badge}</Text> : null}
    </View>
    <Text style={{ color: c.text2, fontSize: 12, lineHeight: 17, fontWeight: '500' }}>{hint}</Text>
  </View>;

  return <View style={{ gap: 10 }}>
    <HeroCard style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Icon name="sparkle" size={18} color="#FFFFFF" />
        <Text accessibilityRole="header" style={{ flex: 1, color: '#FFFFFF', fontSize: 17, lineHeight: 23, fontWeight: '700' }}>{t('proFilters.title')}</Text>
      </View>
      <Text style={{ color: '#FFFFFFD9', fontSize: 13, lineHeight: 18, fontWeight: '500' }}>{t(`proFilters.body.${appId}`)}</Text>
      {isPro ? null : <Pressable accessibilityRole="button" onPress={openPro} style={({ pressed }) => ({ marginTop: 6, minHeight: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF', opacity: pressed ? 0.86 : 1 })}>
        <Text style={{ color: '#4338CA', fontSize: 14, fontWeight: '700' }}>{t('proFilters.seePro')}</Text>
      </Pressable>}
    </HeroCard>
    <ListCard>
      {proFiltersFor(appId).map((filter, index) => {
        const allowed = canUseFeature(isPro, filterFeature(appId, filter)!);
        const title = t(`proFilters.${appId}.${filter}.title`);
        const hint = t(`proFilters.${appId}.${filter}.hint`);
        const on = allowed && (Boolean(filters[filter]) || (locked && lockedOn(filter)));
        const press = !allowed ? () => setOffer({ title, hint }) : locked ? onLockedPress : undefined;
        return <Pressable key={filter} disabled={!press} onPress={press} style={{ ...row, borderTopWidth: index ? 1 : 0, borderTopColor: c.line }}>
          <IconTile name={ICONS[filter] ?? 'sparkle'} tone={on ? 'mint' : 'accent'} />
          {label(title, hint, BETA.includes(filter) ? t('proFilters.beta') : undefined)}
          {allowed ? <View>
            <Toggle label={title} value={on} disabled={locked} onDisabledPress={onLockedPress} onChange={(next) => { if (next) onEnable(filter); else onRequestTurnOff(filter); }} />
            <CelebrationBurst trigger={bursts[filter] ?? 0} />
          </View> : <ProBadge />}
        </Pressable>;
      })}
      <Pressable accessibilityRole="button" onPress={!sessionAllowed ? () => setOffer(sessionText) : () => setSessionOpen(true)} style={{ ...row, borderTopWidth: 1, borderTopColor: c.line }}>
        <IconTile name="clock" tone={sessionAllowed && sessionLimit ? 'mint' : 'accent'} />
        {label(sessionText.title, sessionText.hint)}
        {sessionAllowed ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <Text style={{ color: c.text2, fontSize: 13, fontWeight: '600' }}>{sessionLimit ? formatDuration(sessionLimit, locale) : t('proFilters.session.off')}</Text>
          <Icon name="chevron" size={16} color={c.text3} />
        </View> : <ProBadge />}
      </Pressable>
      {appId === 'youtube' ? <Pressable accessibilityRole="button" onPress={() => { if (sleepAllowed) router.push({ pathname: '/browser/[appId]', params: { appId } }); else setOffer({ title: t('proFilters.sleep.title'), hint: t('proFilters.sleep.hint') }); }} style={{ ...row, borderTopWidth: 1, borderTopColor: c.line }}>
        <IconTile name="moon" />
        {label(t('proFilters.sleep.title'), t(sleepAllowed ? 'proFilters.sleep.where' : 'proFilters.sleep.hint'))}
        {sleepAllowed ? <Icon name="chevron" size={16} color={c.text3} /> : <ProBadge />}
      </Pressable> : null}
    </ListCard>
    <Text style={{ paddingHorizontal: 4, color: c.text2, fontSize: 12, lineHeight: 17, fontWeight: '500' }}>
      {[t('proFilters.freeNote', { feature: shortVideoName }), appId === 'instagram' ? t('proFilters.betaNote') : null].filter(Boolean).join(' ')}
    </Text>

    <Sheet visible={Boolean(offer)} onClose={() => setOffer(null)} title={offer?.title ?? ''} message={offer?.hint}>
      <SheetActions cancel={t('subscription.notNow')} confirm={t('subscription.viewPro')} onCancel={() => setOffer(null)} onConfirm={() => { setOffer(null); openPro(); }} />
    </Sheet>
    <MinutesSheet visible={sessionOpen} title={sessionText.title} message={sessionText.hint} off={t('proFilters.session.off')} options={SESSION_LIMIT_OPTIONS} value={sessionLimit}
      onClose={() => setSessionOpen(false)} onPick={(minutes) => { setSessionLimit(appId, minutes); setSessionOpen(false); }} />
  </View>;
}

/** A short list of minutes with an "off" choice; used by the session limit and the sleep timer. */
export function MinutesSheet({ visible, title, message, off, options, value, onClose, onPick }: { visible: boolean; title: string; message: string; off: string; options: readonly number[]; value: number | null; onClose: () => void; onPick: (minutes: number | null) => void }) {
  const c = useAppTheme();
  const locale = useAppStore((state) => state.selectedLanguage);
  return <Sheet visible={visible} onClose={onClose} title={title} message={message}>
    <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {[null, ...options].map((minutes) => {
        const selected = minutes === value;
        const text = minutes === null ? off : formatDuration(minutes, locale);
        return <Pressable key={String(minutes)} accessibilityRole="radio" accessibilityState={{ selected }} accessibilityLabel={text} onPress={() => onPick(minutes)}
          style={{ paddingHorizontal: 16, height: 44, borderRadius: 14, justifyContent: 'center', backgroundColor: selected ? c.accent : c.card2 }}>
          <Text style={{ color: selected ? '#FFFFFF' : c.text, fontSize: 14, fontWeight: '600' }}>{text}</Text>
        </Pressable>;
      })}
    </View>
  </Sheet>;
}
