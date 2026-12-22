import { customTrackId, songNameFromUri, trackById } from '../src/config/montageMusic';

describe('custom songs', () => {
  const uri = 'file:///data/user/0/app/cache/DocumentPicker/abc/Our%20First%20Dance.mp3';

  it('round-trips a picked file through the plan’s trackId', () => {
    const track = trackById(customTrackId(uri));
    expect(track).toMatchObject({ uri, module: null, genre: 'yours', label: 'Our First Dance' });
  });

  it('names songs from the file, with sensible fallbacks', () => {
    expect(songNameFromUri('file:///x/song.m4a')).toBe('song');
    expect(songNameFromUri('file:///x/100%25 love.mp3')).toBe('100% love');
    expect(songNameFromUri('file:///x/bad%E0name.mp3')).toBe('bad%E0name');
    expect(songNameFromUri('file:///x/')).toBe('Your song');
  });

  it('still resolves bundled ids and rejects unknown ones', () => {
    expect(trackById('still-morning')?.label).toBe('Still Morning');
    expect(trackById('nope')).toBeNull();
    expect(trackById(null)).toBeNull();
  });
});
