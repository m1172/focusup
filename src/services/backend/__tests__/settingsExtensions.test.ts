import { useOnboardingStore } from '../../../store/onboardingStore';
import { addExtensions, readExtensions, saveCompatible, withoutExtensions } from '../settingsExtensions';
import { isCloudSettings } from '../settingsValidation';
import { captureSettingsBackup } from '../settingsBackup';
import { useAppStore } from '../../../store/appStore';
import { useWellbeingStore } from '../../../store/wellbeingStore';
import { BackendError } from '../client';

describe('backup extensions', () => {
  beforeEach(() => {
    const apps = useAppStore.getState().apps;
    useAppStore.setState({ apps: { ...apps, instagram: { enabled: true, filters: { reels: true, stories: true, messagesOnly: false } } }, schedules: [{ id: 'evening', name: 'Evening', start: '20:00', end: '22:00', weekdays: [1], apps: ['instagram'], enabled: true, filters: { instagram: { reels: true, stories: true } } }] });
    useWellbeingStore.setState({ grayscale: true, dailyLimits: { instagram: 30 } });
  });

  it('keeps the old fields in the old format and moves newer settings into extensions', () => {
    const backup = captureSettingsBackup();
    expect(backup.preferences.apps.instagram.filters).toEqual({ reels: true });
    expect(backup.preferences.schedules[0].filters).toEqual({ instagram: { reels: true } });
    expect(backup.extensions).toEqual({ version: 1, resetMinute: 0, postLimit: 3, grayscale: true, dailyLimits: { instagram: 30 }, filters: { instagram: { stories: true, messagesOnly: false } } });
    expect(isCloudSettings(backup)).toBe(true);
    // What an un-updated server receives after the fallback is the original format.
    expect(isCloudSettings(withoutExtensions(backup))).toBe(true);
    expect(withoutExtensions(backup)).not.toHaveProperty('extensions');
  });

  it('puts extensions back on restore, and leaves phone values alone for old backups', () => {
    const backup = captureSettingsBackup();
    expect(readExtensions(backup).apps.instagram.filters).toEqual({ reels: true, stories: true, messagesOnly: false });
    expect(readExtensions(backup).grayscale).toBe(true);
    const old = withoutExtensions(backup);
    expect(readExtensions(old)).toMatchObject({ grayscale: null, dailyLimits: null });
  });

  it('rejects malformed extensions', () => {
    const backup = captureSettingsBackup();
    expect(isCloudSettings({ ...backup, extensions: { version: 2 } })).toBe(false);
    expect(isCloudSettings({ ...backup, extensions: { version: 1, dailyLimits: { instagram: 0 } } })).toBe(false);
    expect(isCloudSettings({ ...backup, extensions: { version: 1, filters: { instagram: { reels: true } } } })).toBe(false);
    expect(addExtensions({ ...backup, preferences: { ...backup.preferences, apps: readExtensions(backup).apps } }, { grayscale: false, dailyLimits: {} }).extensions).toEqual({ version: 1, grayscale: false, dailyLimits: {}, filters: { instagram: { stories: true, messagesOnly: false } } });
  });

  it('saves without extensions when the server is older, and only then', async () => {
    const backup = captureSettingsBackup();
    const saved = { revision: 2, payload: null, updatedAt: null };
    const save = jest.fn().mockRejectedValueOnce(new BackendError(400, 'VALIDATION_ERROR', 'bad')).mockResolvedValueOnce(saved);
    await expect(saveCompatible(save, 1, backup)).resolves.toBe(saved);
    expect(save).toHaveBeenNthCalledWith(1, 1, backup);
    expect(save.mock.calls[1][1].extensions).not.toHaveProperty('resetMinute');
    expect(save.mock.calls[1][1].extensions.dailyLimits).toEqual(backup.extensions?.dailyLimits);
    const conflict = jest.fn().mockRejectedValue(new BackendError(409, 'REVISION_CONFLICT', 'conflict'));
    await expect(saveCompatible(conflict, 1, backup)).rejects.toMatchObject({ code: 'REVISION_CONFLICT' });
    expect(conflict).toHaveBeenCalledTimes(1);
  });

  it('backs up Pro filters and session limits, and restores them', () => {
    const apps = useAppStore.getState().apps;
    useAppStore.setState({ apps: { ...apps, instagram: { enabled: true, filters: { reels: true, videoPosts: true, stories: false } }, youtube: { enabled: true, filters: { shorts: true, comments: true, searchOnly: true } }, tiktok: { enabled: true, filters: { forYou: true, friends: false, messagesOnly: true } } } });
    useWellbeingStore.setState({ sessionLimits: { youtube: 15 } });
    const backup = captureSettingsBackup();
    expect(isCloudSettings(backup)).toBe(true);
    expect(backup.preferences.apps.tiktok.filters).toEqual({ forYou: true });
    expect(backup.extensions?.sessionLimits).toEqual({ youtube: 15 });
    const restored = readExtensions(backup);
    expect(restored.apps.instagram.filters).toEqual({ reels: true, videoPosts: true, stories: false });
    expect(restored.apps.youtube.filters).toEqual({ shorts: true, comments: true, searchOnly: true });
    expect(restored.apps.tiktok.filters).toEqual({ forYou: true, friends: false, messagesOnly: true });
    expect(restored.sessionLimits).toEqual({ youtube: 15 });
    expect(isCloudSettings({ ...backup, extensions: { ...backup.extensions, sessionLimits: { youtube: 0 } } })).toBe(false);
  });

  it('a server without the Pro filters still gets everything it knows', async () => {
    useAppStore.setState({ apps: { ...useAppStore.getState().apps, instagram: { enabled: true, filters: { reels: true, stories: true, videoPosts: true } }, tiktok: { enabled: true, filters: { forYou: true, search: true } } } });
    useWellbeingStore.setState({ sessionLimits: { instagram: 10 } });
    const backup = captureSettingsBackup();
    const saved = { revision: 2, payload: null, updatedAt: null };
    const save = jest.fn().mockRejectedValueOnce(new BackendError(400, 'VALIDATION_ERROR', 'bad')).mockRejectedValueOnce(new BackendError(400, 'VALIDATION_ERROR', 'bad')).mockResolvedValueOnce(saved);
    await expect(saveCompatible(save, 1, backup)).resolves.toBe(saved);
    // First without the reset time and Post mode allowance, then without the Pro filters too.
    expect(save.mock.calls[1][1].extensions).toMatchObject({ sessionLimits: { instagram: 10 }, filters: { youtube: { searchOnly: true } } });
    expect(save.mock.calls[1][1].extensions).not.toHaveProperty('postLimit');
    expect(save.mock.calls[2][1].extensions).toEqual({ version: 1, grayscale: true, dailyLimits: { instagram: 30 }, filters: { instagram: { stories: true } } });
  });
});

it('keeps both personal text and the chosen goal out of backups', () => {
  const { setReason } = useOnboardingStore.getState();
  const original = JSON.stringify(captureSettingsBackup());
  expect(original).not.toContain('"reason"');
  setReason({ kind: 'own', text: 'private words' });
  expect(JSON.stringify(captureSettingsBackup())).toBe(original);
  setReason({ kind: 'goal', key: 'learning' });
  expect(JSON.stringify(captureSettingsBackup())).toBe(original);
  setReason(null);
});
