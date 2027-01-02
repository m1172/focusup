import i18n from '../../i18n';
import type { SocialAppId } from '../../types/app';
import { appCatalog } from '../apps/catalog';

/** A small drawing of what the phone shows at a step. The words come from the phone's own screens. */
export type GuidePicture =
  /** A line to tap in a Settings list, with the list's heading. */
  | { kind: 'row'; title: string; heading?: string; note?: string; /** Not OwnMinute's own line, so no logo. */ plain?: true }
  | { kind: 'switch'; title: string }
  | { kind: 'choice'; title: string }
  | { kind: 'buttons'; yes: string; no: string }
  /** Apple's app list, which OwnMinute opens itself. */
  | { kind: 'appleList'; group: string; appId: SocialAppId }
  | { kind: 'appleSave'; save: string };
export type GuideStep = { text: string; picture?: GuidePicture; note?: string };

/** What the access page shows before a system permission: what happens, the steps, and what OwnMinute does not see. */
export type AccessRequest = {
  title: string; body?: string; steps: GuideStep[]; privacy?: string; action: string;
  /** The page leads to a system permission request and cannot be skipped (`permissionMessageMustContinue`, App Review 5.1.1(iv)). */
  mustContinue?: boolean;
};
export type PendingAccess = AccessRequest & { resolve: (accepted: boolean) => void };

let host: ((request: PendingAccess) => void) | null = null;

/** The sheet in the root layout registers itself here; without it (tests) the caller falls back to an alert. */
export function setAccessPromptHost(next: ((request: PendingAccess) => void) | null) { host = next; }

/** Shows the access page and resolves with the answer, or returns null when no page is mounted. */
export function askAccess(request: AccessRequest): Promise<boolean> | null {
  const show = host;
  return show ? new Promise<boolean>((resolve) => show({ ...request, resolve })) : null;
}

const words = (key: string): string[] => {
  const list = i18n.t(`simple.access.${key}`, { returnObjects: true }) as unknown;
  return Array.isArray(list) ? list.filter((item): item is string => typeof item === 'string') : [];
};
const word = (key: string, values?: Record<string, string>) => i18n.t(`simple.access.${key}`, values);
const guide = (texts: string[], pictures: (GuidePicture | undefined)[]): GuideStep[] => texts.map((text, index) => ({ text, ...(pictures[index] ? { picture: pictures[index] } : {}) }));

/**
 * The steps the person does on the system screens, each with a drawing of that screen. Apple's own permission
 * question gets words only: Apple does not want apps to picture it or point at its Allow button.
 */
export function accessSteps(state: 'needsPermission' | 'needsSelection', appId: SocialAppId, ios: boolean): GuideStep[] {
  if (ios) {
    const pick: GuideStep[] = [
      { text: word('tick', { name: appCatalog[appId].name }), picture: { kind: 'appleList', group: word('pic.social'), appId } },
      { text: word('save'), picture: { kind: 'appleSave', save: word('pic.save') } },
    ];
    return state === 'needsSelection' ? pick : [{ text: word('allowScreenTime') }, ...pick];
  }
  return guide(words('android'), [
    { kind: 'row', heading: word('pic.downloaded'), title: word('pic.service'), note: word('pic.off') },
    { kind: 'switch', title: word('pic.service') },
    { kind: 'buttons', yes: word('pic.allow'), no: word('pic.deny') },
  ]).map((step, index) => (index === 2 ? { ...step, note: word('androidWarning') } : step));
}

/** Android: letting OwnMinute run in the background. */
export const batterySteps = () => guide(words('battery'), [{ kind: 'row', title: 'OwnMinute' }, { kind: 'row', title: word('pic.background'), plain: true }, { kind: 'choice', title: word('pic.unrestricted') }]);

/** Android: usage access, for the real minutes in onboarding. */
export const usageSteps = () => guide(words('usage'), [{ kind: 'row', title: 'OwnMinute' }, { kind: 'switch', title: word('pic.usage') }]);

/** Shows how to change an Android setting, then says whether to open Settings. Without a mounted page it goes straight there. */
export const showGuide = (steps: GuideStep[]): Promise<boolean> =>
  askAccess({ title: word('howTitle'), steps, action: word('openSettings') }) ?? Promise.resolve(true);

/**
 * Android reads the reason and the privacy text first and agrees, then sees the pictures right before Settings opens.
 * On iPhone a page before a system question must lead straight to it, so everything is on one page.
 */
export function accessPages({ steps, privacy }: Pick<AccessRequest, 'steps' | 'privacy'>, ios: boolean): ('why' | 'how' | 'all')[] {
  if (ios) return ['all'];
  return [...(privacy || !steps.length ? ['why' as const] : []), ...(steps.length ? ['how' as const] : [])];
}

/** One plain sentence about what the permission lets OwnMinute see. Android has no extra step for choosing the app. */
export function accessPrivacy(state: 'needsPermission' | 'needsSelection', ios: boolean): string | undefined {
  if (state === 'needsSelection') return undefined;
  return i18n.t(ios ? 'wellbeing.disclosureIOS' : 'wellbeing.disclosureAndroid');
}
