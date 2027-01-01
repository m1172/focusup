import { useCallback } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { Redirect, router, useFocusEffect } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Text } from '../../components/Typography';
import { AppIcon } from '../../components/AppIcon';
import { Icon } from '../../components/Icon';
import { ActionButton, Card, EmptyState, Heading, Note, Pill, Screen } from '../../components/ui';
import { useShowsChildrenTab } from '../../features/family/childrenTab';
import { timeAgo } from '../../features/family/format';
import { useFamilyParentStore } from '../../features/family/parentData';
import { childState, statusVariant } from '../../features/family/status';
import { summarizeUsage } from '../../features/family/usage';
import { ageBand, BROWSER_APPS } from '../../services/family/policy';
import type { FamilyChild } from '../../services/family/types';
import { useAppTheme } from '../../theme';

const REFRESH_MS = 30_000;

/** One child at a glance: status, last contact, and today's time in each clean browser against its limit. */
function ChildCard({ child }: { child: FamilyChild }) {
  const { t } = useTranslation();
  const c = useAppTheme();
  const state = childState(child);
  const under13 = ageBand(child.birthDate) === 'child';
  const summary = summarizeUsage(child.usage ?? [], child.policy.policy, child.device?.report?.utcOffsetMinutes ?? null);
  const apps = BROWSER_APPS.filter((app) => child.policy.policy.browsers[app]?.enabled);
  const todayTotal = apps.reduce((sum, app) => sum + (summary.today[app].minutes ?? 0), 0);
  const reported = summary.days[0]?.reported ?? false;
  const seen = child.device ? timeAgo(t, child.device.lastSeenAt) : null;
  const minutes = (value: number) => t('family.rules.minutes', { count: value });
  return <Pressable accessibilityRole="button" accessibilityLabel={`${child.nickname}, ${t(`family.status.${state}`)}`}
    onPress={() => router.push({ pathname: '/family/child/[childId]', params: { childId: child.id } })}
    style={({ pressed }) => ({ padding: 14, gap: 12, borderRadius: 18, backgroundColor: c.card, boxShadow: c.sh, transform: [{ scale: pressed ? 0.985 : 1 }] })}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <View style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: c.primarySoft }}>
        <Text style={{ color: c.primary, fontSize: 15, fontWeight: '700' }}>{child.nickname.trim().charAt(0).toUpperCase() || '?'}</Text>
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text numberOfLines={1} style={{ color: c.text, fontSize: 15, lineHeight: 20, fontWeight: '700' }}>{child.nickname}</Text>
        <Text numberOfLines={2} style={{ color: c.text2, fontSize: 12, lineHeight: 17, fontWeight: '500' }}>{seen ? t('family.parent.lastContact', { time: seen }) : t('family.parent.neverContacted')}</Text>
      </View>
      <View style={{ maxWidth: '42%' }}><Pill label={t(`family.status.${state}`)} variant={statusVariant[state]} /></View>
      <Icon name="chevron" size={16} color={c.text3} strokeWidth={2.2} />
    </View>

    {under13 ? <Text style={{ color: c.text2, fontSize: 13, lineHeight: 18 }}>{t('family.tab.blockingOnly')}</Text>
      : apps.length === 0 ? <Text style={{ color: c.text2, fontSize: 13, lineHeight: 18 }}>{t('family.tab.noBrowsers')}</Text>
      : <View style={{ gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
          <Text style={{ color: c.text2, fontSize: 13, fontWeight: '600' }}>{t('family.parent.usageToday')}</Text>
          <Text style={{ color: c.text, fontSize: 14, fontWeight: '700' }}>{reported ? minutes(todayTotal) : t('family.parent.usageNotReported')}</Text>
        </View>
        {apps.map((app) => {
          const today = summary.today[app];
          const share = today.minutes !== null && today.limit ? Math.min(1, today.minutes / today.limit) : 0;
          return <View key={app} style={{ gap: 6 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <AppIcon appId={app} size={22} />
              <Text style={{ flex: 1, color: c.text, fontSize: 14, fontWeight: '600' }}>{app === 'instagram' ? 'Instagram' : app === 'youtube' ? 'YouTube' : 'TikTok'}</Text>
              <Text style={{ color: today.overLimit ? c.red : today.minutes === null ? c.text3 : c.text2, fontSize: 13, fontWeight: '600' }}>
                {today.minutes === null ? '–' : today.limit !== null ? t('family.parent.usageOfLimit', { used: minutes(today.minutes), limit: minutes(today.limit) }) : minutes(today.minutes)}
              </Text>
            </View>
            {today.limit !== null ? <View style={{ height: 4, borderRadius: 2, backgroundColor: c.card2, overflow: 'hidden' }}><View style={{ width: `${Math.round(share * 100)}%`, height: 4, borderRadius: 2, backgroundColor: today.overLimit ? c.red : c.accent }} /></View> : null}
          </View>;
        })}
      </View>}
  </Pressable>;
}

/** The parent's Children tab (OwnMinute Family): every child's time and protection at a glance. */
export default function ChildrenScreen() {
  const { t } = useTranslation();
  const c = useAppTheme();
  const allowed = useShowsChildrenTab();
  const overview = useFamilyParentStore((state) => state.overview);
  const failed = useFamilyParentStore((state) => state.failed);
  const load = useFamilyParentStore((state) => state.load);
  useFocusEffect(useCallback(() => {
    if (!allowed) return undefined;
    void load();
    const timer = setInterval(() => { void load(); }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [allowed, load]));

  if (!allowed) return <Redirect href="/(tabs)" />;
  const children = overview?.children ?? [];
  return <Screen glowDarkOnly>
    <Heading size="large" title={t('family.tab.title')} />
    {!overview ? (failed
      ? <Note tone="amber" icon="info">{t('family.parent.loadFailed')}</Note>
      : <ActivityIndicator accessibilityLabel={t('cloudAuth.loading')} />)
      : !overview.family || children.length === 0
        ? <Card>
          <EmptyState icon="users" title={t('family.tab.emptyTitle')} message={t('family.tab.emptyBody')} />
          <ActionButton title={t(overview.family ? 'family.parent.addChild' : 'family.tab.setUp')} onPress={() => router.push(overview.family ? '/family/add-child' : '/family')} />
        </Card>
        : <>
          {children.map((child) => <ChildCard key={child.id} child={child} />)}
          <ActionButton secondary title={`+ ${t('family.parent.addChild')}`} onPress={() => router.push('/family/add-child')} />
        </>}
    <Text style={{ paddingHorizontal: 4, color: c.text2, fontSize: 12, lineHeight: 17, fontWeight: '500' }}>{t('family.tab.privacy')}</Text>
  </Screen>;
}
