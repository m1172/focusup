import { useEffect } from 'react';
import * as Linking from 'expo-linking';
import { router, usePathname, useSegments } from 'expo-router';
import { useOnboardingStore } from '../../store/onboardingStore';
import { useTogetherStore } from '../../store/togetherStore';
import { inviteStep, linkedInvite } from './entry';

/**
 * Keeps the invite from a link that opened the app, also before sign-in, and opens it once on Home.
 * Someone who is signed in gets the join screen from the router itself; then nothing is left to open.
 */
export function InviteCatcher({ enabled }: { enabled: boolean }) {
  const url = Linking.useLinkingURL();
  const homeShown = useSegments()[0] === '(tabs)';
  const joinShown = usePathname() === '/together/join';
  const protectPending = useOnboardingStore((state) => state.protectPending);
  const pendingInvite = useTogetherStore((state) => state.pendingInvite);
  useEffect(() => {
    const code = linkedInvite(url);
    if (code) useTogetherStore.setState({ pendingInvite: code });
  }, [url]);
  useEffect(() => {
    if (joinShown) { if (pendingInvite) useTogetherStore.setState({ pendingInvite: null }); return; }
    if (enabled && pendingInvite && inviteStep({ pendingInvite, homeShown, protectPending }) === 'open') router.push({ pathname: '/together/join', params: { code: pendingInvite } });
  }, [enabled, homeShown, joinShown, pendingInvite, protectPending]);
  return null;
}
