import { partnerStatus } from '../src/storage/partnerStatus';

describe('partnerStatus', () => {
  it('is waiting while this account is the only member', () => {
    expect(partnerStatus([{ userId: 'me', role: 'owner' }], 'me')).toBe('waiting');
  });

  it('is joined once another account is a member', () => {
    expect(
      partnerStatus(
        [
          { userId: 'me', role: 'owner' },
          { userId: 'them', role: 'partner' },
        ],
        'me'
      )
    ).toBe('joined');
  });

  it('is joined from the partner’s side too', () => {
    expect(
      partnerStatus(
        [
          { userId: 'owner', role: 'owner' },
          { userId: 'me', role: 'partner' },
        ],
        'me'
      )
    ).toBe('joined');
  });

  it('is waiting when the member list is empty (e.g. not visible yet)', () => {
    expect(partnerStatus([], 'me')).toBe('waiting');
  });
});
