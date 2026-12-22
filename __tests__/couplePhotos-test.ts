import { isLocalPhoto, partnerPhotoPath, photoContentType, photoExtension } from '../src/services/couplePhotoPaths';

// setup.ts mocks services/auth (it builds a live client at import time); the
// name helpers are pure, so take the real ones.
const { fullNameOf, normalizeFullName } = jest.requireActual('../src/services/auth');

describe('partner photo paths', () => {
  it('puts each photo under its wedding folder, new name every time', () => {
    expect(partnerPhotoPath('w1', 2, 'jpg', 1700000000000)).toBe('w1/partner2-1700000000000.jpg');
    expect(partnerPhotoPath('w1', 1, 'png', 1)).not.toBe(partnerPhotoPath('w1', 1, 'png', 2));
  });

  it('keeps known image types and defaults the rest to JPEG', () => {
    expect(photoExtension('file:///cache/IMG_1.HEIC')).toBe('heic');
    expect(photoExtension('file:///cache/photo.png?x=1')).toBe('png');
    expect(photoExtension('file:///cache/noext')).toBe('jpg');
    expect(photoContentType('heic')).toBe('image/heic');
    expect(photoContentType('weird')).toBe('image/jpeg');
  });

  it('tells local files from bucket paths', () => {
    expect(isLocalPhoto('file:///docs/couple/partner1.jpg')).toBe(true);
    expect(isLocalPhoto('w1/partner1-1.jpg')).toBe(false);
  });
});

describe('full name on the account', () => {
  it('tidies spacing', () => {
    expect(normalizeFullName('  Airah   Khan ')).toBe('Airah Khan');
  });

  it('reads it from the account, if there is one', () => {
    expect(fullNameOf({ user_metadata: { full_name: ' Airah  Khan' } })).toBe('Airah Khan');
    expect(fullNameOf({ user_metadata: {} })).toBeNull();
    expect(fullNameOf({ user_metadata: { full_name: '   ' } })).toBeNull();
    expect(fullNameOf(null)).toBeNull();
  });
});
