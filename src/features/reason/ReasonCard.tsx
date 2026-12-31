import { useTranslation } from 'react-i18next';
import { PostHogMaskView } from 'posthog-react-native';
import { Text } from '../../components/Typography';
import { useAppTheme } from '../../theme';
import { reasonText, type Reason } from './reason';

export function ReasonCard({ reason }: { reason: Reason }) {
  const { t } = useTranslation();
  const c = useAppTheme();
  return <PostHogMaskView style={{ backgroundColor: c.soft, borderRadius: 18, padding: 14, gap: 4 }}>
    <Text style={{ color: c.ink, fontSize: 13, fontWeight: '600', textAlign: 'center' }}>{t(reason.kind === 'own' ? 'reason.youWrote' : 'reason.youChose')}</Text>
    <Text style={{ color: c.text, fontSize: 17, lineHeight: 23, fontWeight: '700', textAlign: 'center' }}>{reasonText(reason, t)}</Text>
  </PostHogMaskView>;
}
