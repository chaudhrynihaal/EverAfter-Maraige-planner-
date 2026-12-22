import { AppData, CoupleProfile } from '../src/storage/types';
import { DEFAULT_WEDDING_DETAILS } from '../src/storage/defaults';
import {
  applyWeddingDate,
  clampGuestEstimate,
  firstName,
  partnersFromHere,
  profilePatchFromHere,
  slotForMembership,
  toggleStyle,
  weddingDateFor,
} from '../src/storage/weddingDetails';
import { applyRemoteRows, diffSyncedEntities, RemoteEntity } from '../src/storage/syncDomains';
import { countryByCode, searchCountries } from '../src/utils/countries';

function profile(over: Partial<CoupleProfile> = {}): CoupleProfile {
  return {
    weddingId: 'w1',
    weddingSecret: 's',
    partner1Name: 'Airah',
    partner2Name: 'Zayn',
    engagementDate: null,
    weddingDate: null,
    onboardingComplete: false,
    appLockEnabled: false,
    appLockPin: null,
    biometricEnabled: false,
    themeMode: 'system',
    activeProfileName: null,
    currencyCode: 'PKR',
    currencyAutoDetected: true,
    ...DEFAULT_WEDDING_DETAILS,
    mySlot: 1,
    ...over,
  };
}

const data = (over: Partial<AppData> = {}): AppData =>
  ({
    profile: profile(),
    tasks: [
      { id: 't1', title: 'Book venue', dueDate: '2027-01-01', originalOffsetDays: 60 },
      { id: 't2', title: 'No offset', dueDate: '2026-12-01', originalOffsetDays: null },
    ],
    totalBudget: 0,
    ...over,
  }) as unknown as AppData;

describe('wedding date', () => {
  it('plans a month-only date against the 1st', () => {
    expect(weddingDateFor('month', '2027-08-17')).toBe('2027-08-01');
    expect(weddingDateFor('exact', '2027-08-17')).toBe('2027-08-17');
    expect(weddingDateFor('undecided', '2027-08-17')).toBeNull();
    expect(weddingDateFor('month', null)).toBeNull();
  });

  it('moves tasks planned relative to the date, and only those', () => {
    const out = applyWeddingDate(data(), 'month', '2027-08-20');
    expect(out.profile).toMatchObject({ weddingDate: '2027-08-01', weddingDatePrecision: 'month' });
    expect(out.tasks[0].dueDate).toBe('2027-06-02'); // 60 days before 1 Aug
    expect(out.tasks[1].dueDate).toBe('2026-12-01');
  });

  it('keeps task dates when the date becomes undecided', () => {
    const out = applyWeddingDate(data(), 'undecided', null);
    expect(out.profile.weddingDate).toBeNull();
    expect(out.tasks[0].dueDate).toBe('2027-01-01');
  });
});

describe('styles and estimates', () => {
  it('toggles styles and caps them at three', () => {
    expect(toggleStyle([], 'modern')).toEqual(['modern']);
    expect(toggleStyle(['modern'], 'modern')).toEqual([]);
    expect(toggleStyle(['modern', 'beach', 'garden'], 'luxury')).toEqual(['modern', 'beach', 'garden']);
  });

  it('keeps the guest estimate a sensible whole number', () => {
    expect(clampGuestEstimate(250.4)).toBe(250);
    expect(clampGuestEstimate(-5)).toBe(0);
    expect(clampGuestEstimate(99999)).toBe(2000);
    expect(clampGuestEstimate(null)).toBeNull();
    expect(clampGuestEstimate(NaN)).toBeNull();
  });
});

describe('you and your partner', () => {
  it('reads the plan from each phone’s point of view', () => {
    const p = profile({ partner1Role: 'bride', partner2Role: 'groom' });
    expect(partnersFromHere(p).me).toEqual({ slot: 1, name: 'Airah', role: 'bride' });
    expect(partnersFromHere({ ...p, mySlot: 2 }).me).toEqual({ slot: 2, name: 'Zayn', role: 'groom' });
    expect(partnersFromHere({ ...p, mySlot: 2 }).partner.name).toBe('Airah');
  });

  it('writes "your" answers into this phone’s slot', () => {
    expect(profilePatchFromHere(2, { myName: ' Zayn ', partnerName: 'Airah', myRole: 'groom' })).toEqual({
      partner2Name: 'Zayn',
      partner1Name: 'Airah',
      partner2Role: 'groom',
    });
    expect(profilePatchFromHere(1, { partnerRole: 'partner' })).toEqual({ partner2Role: 'partner' });
  });

  it('maps membership to a slot and names to a greeting', () => {
    expect(slotForMembership('owner')).toBe(1);
    expect(slotForMembership('partner')).toBe(2);
    expect(firstName('  Airah Khan ')).toBe('Airah');
    expect(firstName(null)).toBe('');
  });
});

describe('sync of the new details', () => {
  it('queues the plan row when an onboarding answer changes, but not for mySlot', () => {
    const prev = data();
    const next = { ...prev, profile: { ...prev.profile, styles: ['garden' as const] } };
    expect(diffSyncedEntities(prev, next)).toEqual([{ domain: 'plan', entityId: 'plan' }]);
    expect(diffSyncedEntities(prev, { ...prev, profile: { ...prev.profile, mySlot: 2 as const } })).toEqual([]);
  });

  it('keeps answers an older app’s plan row doesn’t carry', () => {
    const local = { ...data(), planUpdatedAt: '2026-10-01T00:00:00.000Z' };
    local.profile = { ...local.profile, city: 'Lahore', styles: ['garden'] };
    const oldAppRow: RemoteEntity = {
      domain: 'plan',
      entity_id: 'plan',
      payload: { partner1Name: 'Airah K', totalBudget: 1000 },
      deleted: false,
      updated_at: '2026-10-02T00:00:00.000Z',
      server_at: '2026-10-02T00:00:00.000Z',
    };
    const out = applyRemoteRows(local, [oldAppRow]);
    expect(out.profile).toMatchObject({ partner1Name: 'Airah K', city: 'Lahore', styles: ['garden'] });
  });
});

describe('countries', () => {
  it('looks up by code and searches by name, accents ignored', () => {
    expect(countryByCode('pk')?.name).toBe('Pakistan');
    expect(countryByCode('ZZ')).toBeNull();
    expect(searchCountries('pak')[0].code).toBe('PK');
    expect(searchCountries('cote').map((c) => c.code)).toContain('CI');
    expect(searchCountries('united').length).toBeGreaterThan(2);
  });
});
