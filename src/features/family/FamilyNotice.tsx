import { useEffect, useRef } from 'react';
import { Alert } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useFamilyStore } from '../../store/familyStore';

/** Tells the person once that family rules were lifted from this phone (removed, replaced, or ended at 18). */
export function FamilyNotice() {
  const { t } = useTranslation();
  const notice = useFamilyStore((state) => state.notice);
  // The notice being shown, so a language change while it is open doesn't put a second alert on top.
  const shown = useRef<string | null>(null);
  useEffect(() => {
    if (!notice) { shown.current = null; return; }
    if (shown.current === notice) return;
    shown.current = notice;
    const dismiss = () => useFamilyStore.getState().dismissNotice();
    Alert.alert(t(`family.child.notice.${notice}Title`), t(`family.child.notice.${notice}Body`), [{ text: t('family.child.notice.ok'), onPress: dismiss }], { cancelable: true, onDismiss: dismiss });
  }, [notice, t]);
  return null;
}
