import { useSegments } from 'expo-router';

/**
 * Whether the launch screen ("/" or "/start") has moved on. Until then it is about to open the first screen with
 * `router.replace` (useEntryRedirect), which would close anything opened over it, such as what a tapped notification opens.
 */
export function useLaunchDone(): boolean {
  const first: string | undefined = useSegments()[0];
  return first !== undefined && first !== 'start';
}
