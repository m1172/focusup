import type { TFunction } from 'i18next';
import { Alert } from 'react-native';
import { BackendError } from '../../services/backend/client';
import { afterError } from './createJoin';

/** Says in plain words why a group action did not work. */
export function alertError(t: TFunction, error: unknown) {
  const next = afterError(error instanceof BackendError ? error.code : '');
  Alert.alert(t('together.title'), t('textKey' in next ? next.textKey : 'together.errors.unknown'));
}
