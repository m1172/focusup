import type { TFunction } from 'i18next';
import { Alert } from 'react-native';
import { leaveGroup } from '../../services/together/sync';

/** Asks once, then leaves at once, also without a connection. */
export function confirmLeave(t: TFunction, onLeft: () => void) {
  Alert.alert(t('together.leave.title'), t('together.leave.body'), [
    { text: t('together.leave.stay'), style: 'cancel' },
    { text: t('together.leave.confirm'), style: 'destructive', onPress: () => { leaveGroup(); onLeft(); } },
  ]);
}
