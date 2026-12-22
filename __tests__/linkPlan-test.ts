import { linkedWeddingId, profilePatchForLink } from '../src/storage/linkPlan';

describe('linkedWeddingId', () => {
  it('stays on the local wedding when the account belongs to it', () => {
    expect(linkedWeddingId(['other', 'local'], 'local')).toBe('local');
  });

  it('adopts the account’s wedding on a new phone', () => {
    expect(linkedWeddingId(['shared'], 'fresh-install')).toBe('shared');
  });

  it('is unlinked when the account belongs to no wedding', () => {
    expect(linkedWeddingId([], 'local')).toBeNull();
  });
});

describe('profilePatchForLink', () => {
  const local = { weddingId: 'w1', weddingSecret: 'phone-own-secret' };

  it('changes nothing when phone and server agree', () => {
    expect(profilePatchForLink({ weddingId: 'w1', weddingSecret: 's' }, 'w1', 's')).toBeNull();
  });

  it('adopts the server secret on a joined partner’s phone', () => {
    expect(profilePatchForLink(local, 'w1', 'shared-secret')).toEqual({ weddingSecret: 'shared-secret' });
  });

  it('adopts both wedding and secret when signing in somewhere new', () => {
    expect(profilePatchForLink(local, 'w2', 'shared-secret')).toEqual({ weddingId: 'w2', weddingSecret: 'shared-secret' });
  });

  it('keeps the phone’s secret when the server one could not be fetched', () => {
    expect(profilePatchForLink(local, 'w1', null)).toBeNull();
    expect(profilePatchForLink(local, 'w2', null)).toEqual({ weddingId: 'w2' });
  });
});
