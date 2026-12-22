// Runs in Pakistan time (UTC+5) on purpose: converting a local date through
// toISOString() used to land a day early anywhere east of UTC.
process.env.TZ = 'Asia/Karachi';

import { addDays, daysBetween, localISODate, todayISO } from '../src/utils/date';

describe('dates east of UTC', () => {
  it('adds days without slipping back a day', () => {
    expect(addDays('2027-08-01', -60)).toBe('2027-06-02');
    expect(addDays('2027-02-28', 1)).toBe('2027-03-01');
    expect(addDays('2027-12-31', 1)).toBe('2028-01-01');
  });

  it('round-trips with daysBetween', () => {
    expect(daysBetween('2027-06-02', '2027-08-01')).toBe(60);
    expect(daysBetween('2027-08-01', addDays('2027-08-01', 45))).toBe(45);
  });

  it('reads a picked date as the local calendar day', () => {
    // Local midnight on 17 Aug is 16 Aug 19:00 UTC.
    expect(localISODate(new Date(2027, 7, 17, 0, 0))).toBe('2027-08-17');
    expect(localISODate(new Date(2027, 7, 17, 23, 59))).toBe('2027-08-17');
  });

  it('knows today is today just after midnight', () => {
    jest.useFakeTimers().setSystemTime(new Date(2027, 7, 17, 0, 30));
    expect(todayISO()).toBe('2027-08-17');
    jest.useRealTimers();
  });
});
