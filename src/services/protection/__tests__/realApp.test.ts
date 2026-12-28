import { Linking } from 'react-native';
import { openRealApp } from '../realApp';

describe('openRealApp', () => {
  afterEach(() => jest.restoreAllMocks());

  it('opens YouTube itself when the phone does not know youtube://', async () => {
    const opened: string[] = [];
    jest.spyOn(Linking, 'openURL').mockImplementation(async (url: string) => {
      opened.push(url);
      if (url === 'youtube://') throw new Error('No activity found');
    });
    expect(await openRealApp('youtube')).toBe(true);
    expect(opened).toEqual(['youtube://', 'vnd.youtube://www.youtube.com/']);
  });

  it('reports when nothing could be opened', async () => {
    jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('No activity found'));
    expect(await openRealApp('tiktok')).toBe(false);
  });
});
