import type { SubscriptionStatus } from '../subscription/types';
import type { FamilyChild, FamilyClaim, FamilyDeviceSync, FamilyDeviceSyncRequest, FamilyOverview, FamilyPolicyRecord } from '../family/types';
import type { CreateTogetherBody, JoinTogetherBody, TogetherBackBody, TogetherBreakBody, TogetherInvite, TogetherMessage, TogetherView } from '../together/types';
import type { FamilyPolicy } from '../family/policy';
import type { Account, AccountExport, AccountProfile, AuthSession, CloudBackup, CloudSettings, Credentials, OAuthProvider, SupportMessage, SupportThread } from './types';

export class BackendError extends Error {
  constructor(public status: number, public code: string, message: string) { super(message); }
}

type Options = {
  baseUrl: string;
  getAccessToken?: () => string | null | Promise<string | null>;
  /** Replaces the Bearer token with another Authorization value (a supervised phone's `Device <secret>`). */
  getAuthorization?: () => string | null | Promise<string | null>;
  /** Explicit opt-in for a local development server. Keep false in distributed builds. */
  allowInsecureHttp?: boolean;
  fetch?: typeof fetch;
};

/** Tokens are supplied by the caller. This client never persists passwords or tokens,
 * retries writes, or uploads data in the background. Store refresh tokens securely
 * when adding the account UI, and serialize refresh calls to avoid token reuse. */
export function createBackendClient(options: Options) {
  const base = new URL(options.baseUrl);
  if (base.protocol !== 'https:' && !(options.allowInsecureHttp && base.protocol === 'http:')) throw new Error('Backend URL must use HTTPS.');
  if (base.username || base.password || base.search || base.hash || !/^\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]*$/.test(base.pathname)) throw new Error('Backend URL must use a safe base path without credentials or query parameters.');
  // Preserve the Edge Function mount path when adding /v1 routes. A leading
  // slash passed directly to new URL() would discard /functions/v1/focusup-api.
  base.pathname = base.pathname.replace(/\/$/, '') + '/';
  const fetcher = options.fetch ?? fetch;

  async function request<T>(path: string, method = 'GET', body?: unknown, authenticated = true): Promise<T> {
    const token = authenticated && !options.getAuthorization ? await options.getAccessToken?.() : null;
    const authorization = authenticated ? (options.getAuthorization ? await options.getAuthorization() : token ? `Bearer ${token}` : null) : null;
    if (authenticated && !authorization) throw new BackendError(401, 'AUTH_REQUIRED', 'Sign in to continue.');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const response = await fetcher(new URL(path.replace(/^\//, ''), base).toString(), {
        // These tell the server this build understands backup extensions, with the Pro filters, session limits, reset time and Post mode allowance (backend/src/settingsCompat.ts).
        method, headers: { Accept: 'application/json', 'X-Vaqtim-Settings': '2', 'X-Vaqtim-Extras': '1', ...(path === '/v1/me/settings' ? { 'X-Vaqtim-Limits': '1' } : {}), ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(authorization ? { Authorization: authorization } : {}) },
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}), signal: controller.signal,
      });
      if (response.status === 204) return undefined as T;
      const decoded: unknown = await response.json();
      if (!response.ok) {
        const detail = decoded && typeof decoded === 'object' && 'error' in decoded ? decoded.error : null;
        const code = detail && typeof detail === 'object' && 'code' in detail && typeof detail.code === 'string' ? detail.code : 'REQUEST_FAILED';
        const message = detail && typeof detail === 'object' && 'message' in detail && typeof detail.message === 'string' ? detail.message : 'Unable to complete the request.';
        throw new BackendError(response.status, code, message);
      }
      return decoded as T;
    } catch (error) {
      if (error instanceof BackendError) throw error;
      throw new BackendError(0, 'NETWORK_ERROR', 'Unable to reach OwnMinute. Please try again.');
    } finally { clearTimeout(timer); }
  }

  return {
    getProviders: () => request<{ emailPassword: boolean; oauth: OAuthProvider[] }>('/v1/auth/providers', 'GET', undefined, false),
    signUp: (credentials: Credentials) => request<{ session: AuthSession | null; confirmationRequired: boolean }>('/v1/auth/sign-up', 'POST', credentials, false),
    signIn: (credentials: Credentials) => request<AuthSession>('/v1/auth/sign-in', 'POST', credentials, false),
    refresh: (refreshToken: string) => request<AuthSession>('/v1/auth/refresh', 'POST', { refreshToken }, false),
    verifyEmail: (tokenHash: string, type: 'email' | 'recovery') => request<AuthSession>('/v1/auth/verify', 'POST', { tokenHash, type }, false),
    verifyCode: (email: string, token: string, type: 'signup' | 'recovery') => request<AuthSession>('/v1/auth/verify-code', 'POST', { email, token, type }, false),
    resendConfirmation: (email: string, captchaToken?: string) => request<{ message: string }>('/v1/auth/resend-confirmation', 'POST', { email, captchaToken }, false),
    forgotPassword: (email: string, captchaToken?: string) => request<{ message: string }>('/v1/auth/forgot-password', 'POST', { email, captchaToken }, false),
    changePassword: (password: string) => request<void>('/v1/auth/password', 'PATCH', { password }),
    startOAuth: (provider: OAuthProvider, codeChallenge: string) => request<{ url: string; redirectUrl: string }>('/v1/auth/oauth/start', 'POST', { provider, codeChallenge }, false),
    exchangeOAuth: (code: string, codeVerifier: string) => request<AuthSession>('/v1/auth/oauth/exchange', 'POST', { code, codeVerifier }, false),
    signInWithIdToken: (provider: 'apple' | 'google', idToken: string, nonce: string) => request<AuthSession>('/v1/auth/id-token', 'POST', { provider, idToken, nonce }, false),
    signOut: () => request<void>('/v1/auth/sign-out', 'POST'),
    getAccount: () => request<Account>('/v1/me'),
    saveProfile: (displayName: string) => request<AccountProfile>('/v1/me/profile', 'PUT', { displayName }),
    getSettings: () => request<CloudBackup>('/v1/me/settings'),
    saveSettings: (expectedRevision: number, payload: CloudSettings) => request<CloudBackup>('/v1/me/settings', 'PUT', { expectedRevision, payload }),
    deleteSettings: (expectedRevision: number) => request<CloudBackup>('/v1/me/settings', 'DELETE', { expectedRevision }),
    exportAccount: () => request<AccountExport>('/v1/me/export'),
    deleteAccount: () => request<void>('/v1/me', 'DELETE'),
    getSupportMessages: (after = 0) => request<SupportThread>(`/v1/support/messages?after=${Math.max(0, Math.floor(after))}`),
    sendSupportMessage: (body: string, context?: string) => request<SupportMessage>('/v1/support/messages', 'POST', { body, ...(context ? { context } : {}) }),
    saveSupportPushToken: (token: string, platform: 'ios' | 'android') => request<void>('/v1/support/push-token', 'PUT', { token, platform }),
    removeSupportPushToken: (token: string) => request<void>('/v1/support/push-token', 'DELETE', { token }),
    getSubscription: () => request<SubscriptionStatus>('/v1/me/subscription'),
    refreshSubscription: () => request<SubscriptionStatus>('/v1/me/subscription/refresh', 'POST'),
    // OwnMinute Family, parent side. Making a pairing code, removal and deletion need a recent sign-in (REAUTH_REQUIRED).
    getFamily: () => request<FamilyOverview>('/v1/family'),
    setUpFamily: (country: string, consentVersion: string) => request<FamilyOverview>('/v1/family', 'POST', { country, consentVersion }),
    deleteFamily: () => request<{ deleted: boolean }>('/v1/family', 'DELETE'),
    addFamilyChild: (nickname: string, birthDate: string, consentVersion: string) => request<FamilyChild>('/v1/family/children', 'POST', { nickname, birthDate, consentVersion }),
    saveFamilyPolicy: (childId: string, expectedRevision: number, policy: FamilyPolicy) => request<FamilyPolicyRecord>(`/v1/family/children/${encodeURIComponent(childId)}/policy`, 'PUT', { expectedRevision, policy }),
    removeFamilyChild: (childId: string) => request<{ state: 'pending' | 'removed' }>(`/v1/family/children/${encodeURIComponent(childId)}`, 'DELETE'),
    startFamilyPairing: (childId: string) => request<{ code: string; expiresAt: string }>(`/v1/family/children/${encodeURIComponent(childId)}/pairing`, 'POST'),
    cancelFamilyPairing: (childId: string) => request<{ ok: boolean }>(`/v1/family/children/${encodeURIComponent(childId)}/pairing`, 'DELETE'),
    // OwnMinute Family, child phone. Claiming needs no account; the others send `Device <secret>` (getAuthorization).
    claimFamilyPairing: (code: string, platform: 'ios' | 'android', name: string) => request<FamilyClaim>('/v1/family/device/claim', 'POST', { code, platform, name }, false),
    syncFamilyDevice: (body: FamilyDeviceSyncRequest) => request<FamilyDeviceSync>('/v1/family/device/sync', 'POST', body),
    releaseFamilyDevice: () => request<{ ok: boolean }>('/v1/family/device/release', 'POST'),
    endFamilySupervision: () => request<{ state: 'released' }>('/v1/family/device/end-supervision', 'POST'),
    // OwnMinute Together (backend/src/together.ts).
    getTogether: (after = 0) => request<TogetherView>(`/v1/together?after=${Math.max(0, Math.floor(after))}`),
    getOlderTogether: (before: number) => request<{ messages: TogetherMessage[]; more: boolean }>(`/v1/together/messages?before=${Math.max(0, Math.floor(before))}`),
    createTogether: (body: CreateTogetherBody) => request<TogetherView>('/v1/together', 'POST', body),
    getTogetherInvite: (code: string) => request<TogetherInvite>(`/v1/together/invite/${encodeURIComponent(code)}`),
    joinTogether: (body: JoinTogetherBody) => request<TogetherView>('/v1/together/join', 'POST', body),
    leaveTogether: (groupId: string) => request<void>('/v1/together/leave', 'POST', { groupId }),
    sendTogetherMessage: (clientId: string, body: string) => request<TogetherMessage>('/v1/together/messages', 'POST', { clientId, body }),
    reportTogetherStatus: (isProtected: boolean) => request<void>('/v1/together/status', 'POST', { protected: isProtected }),
    sendTogetherBreak: (body: TogetherBreakBody) => request<TogetherMessage>('/v1/together/break', 'POST', body),
    sendTogetherBack: (body: TogetherBackBody) => request<void>('/v1/together/back', 'POST', body),
    reportTogetherMessage: (messageId: number) => request<void>('/v1/together/report', 'POST', { messageId }),
    blockTogetherMember: (memberId: string) => request<void>(`/v1/together/blocks/${encodeURIComponent(memberId)}`, 'PUT'),
    unblockTogether: (blockId: string) => request<void>(`/v1/together/blocks/${encodeURIComponent(blockId)}`, 'DELETE'),
    removeTogetherMember: (memberId: string) => request<void>(`/v1/together/members/${encodeURIComponent(memberId)}`, 'DELETE'),
    muteTogether: (muted: boolean) => request<void>('/v1/together/mute', 'PUT', { muted }),
  };
}

/** The group part of the client. */
export type TogetherApi = Pick<ReturnType<typeof createBackendClient>, 'getTogether' | 'getOlderTogether' | 'createTogether' | 'getTogetherInvite' | 'joinTogether' | 'leaveTogether' | 'sendTogetherMessage'
  | 'reportTogetherStatus' | 'sendTogetherBreak' | 'sendTogetherBack' | 'reportTogetherMessage' | 'blockTogetherMember' | 'unblockTogether' | 'removeTogetherMember' | 'muteTogether'>;
