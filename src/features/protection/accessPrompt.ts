import i18n from '../../i18n';

/** What the access page shows before a system permission: what happens, the steps, and what Vaqtim does not see. */
export type AccessRequest = {
  title: string; body?: string; steps: string[]; privacy?: string; action: string;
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

/** The steps the person does on the system screens, as a short numbered list. */
export function accessSteps(state: 'needsPermission' | 'needsSelection', name: string, ios: boolean): string[] {
  const key = !ios ? 'simple.access.androidSteps' : state === 'needsSelection' ? 'simple.access.chooseSteps' : 'simple.access.iosSteps';
  const steps = i18n.t(key, { name, returnObjects: true }) as unknown;
  return Array.isArray(steps) ? steps.filter((step): step is string => typeof step === 'string') : [];
}

/** One plain sentence about what the permission lets Vaqtim see. Android has no extra step for choosing the app. */
export function accessPrivacy(state: 'needsPermission' | 'needsSelection', ios: boolean): string | undefined {
  if (state === 'needsSelection') return undefined;
  return i18n.t(ios ? 'wellbeing.disclosureIOS' : 'wellbeing.disclosureAndroid');
}
