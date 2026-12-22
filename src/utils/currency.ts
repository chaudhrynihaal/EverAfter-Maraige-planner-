// Currency formatting + a lightweight country->currency map used for
// location-based auto-detection (see SettingsScreen). No backend involved —
// both lists are static and bundled with the app.

export interface CurrencyOption {
  code: string;
  symbol: string;
  label: string;
}

export const CURRENCIES: CurrencyOption[] = [
  { code: 'USD', symbol: '$', label: 'US Dollar' },
  { code: 'EUR', symbol: '€', label: 'Euro' },
  { code: 'GBP', symbol: '£', label: 'British Pound' },
  { code: 'INR', symbol: '₹', label: 'Indian Rupee' },
  { code: 'CAD', symbol: '$', label: 'Canadian Dollar' },
  { code: 'AUD', symbol: '$', label: 'Australian Dollar' },
  { code: 'NZD', symbol: '$', label: 'New Zealand Dollar' },
  { code: 'JPY', symbol: '¥', label: 'Japanese Yen' },
  { code: 'CNY', symbol: '¥', label: 'Chinese Yuan' },
  { code: 'CHF', symbol: 'CHF', label: 'Swiss Franc' },
  { code: 'SEK', symbol: 'kr', label: 'Swedish Krona' },
  { code: 'NOK', symbol: 'kr', label: 'Norwegian Krone' },
  { code: 'DKK', symbol: 'kr', label: 'Danish Krone' },
  { code: 'SGD', symbol: '$', label: 'Singapore Dollar' },
  { code: 'HKD', symbol: '$', label: 'Hong Kong Dollar' },
  { code: 'ZAR', symbol: 'R', label: 'South African Rand' },
  { code: 'AED', symbol: 'د.إ', label: 'UAE Dirham' },
  { code: 'SAR', symbol: '﷼', label: 'Saudi Riyal' },
  { code: 'MXN', symbol: '$', label: 'Mexican Peso' },
  { code: 'BRL', symbol: 'R$', label: 'Brazilian Real' },
  { code: 'PKR', symbol: '₨', label: 'Pakistani Rupee' },
  { code: 'BDT', symbol: '৳', label: 'Bangladeshi Taka' },
  { code: 'IDR', symbol: 'Rp', label: 'Indonesian Rupiah' },
  { code: 'MYR', symbol: 'RM', label: 'Malaysian Ringgit' },
  { code: 'THB', symbol: '฿', label: 'Thai Baht' },
  { code: 'PHP', symbol: '₱', label: 'Philippine Peso' },
  { code: 'KRW', symbol: '₩', label: 'South Korean Won' },
  { code: 'TRY', symbol: '₺', label: 'Turkish Lira' },
  { code: 'RUB', symbol: '₽', label: 'Russian Ruble' },
  { code: 'NGN', symbol: '₦', label: 'Nigerian Naira' },
  { code: 'EGP', symbol: 'E£', label: 'Egyptian Pound' },
  { code: 'PLN', symbol: 'zł', label: 'Polish Złoty' },
];

const CURRENCY_BY_CODE = new Map(CURRENCIES.map((c) => [c.code, c]));

export function currencySymbol(code: string): string {
  return CURRENCY_BY_CODE.get(code)?.symbol ?? code;
}

export function formatCurrency(amount: number, code: string): string {
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency: code,
      maximumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    }).format(amount);
  } catch {
    return `${currencySymbol(code)}${amount.toLocaleString()}`;
  }
}

// The exact locale-rendered "Rs "/"$"/"€" prefix (or suffix) formatCurrency
// produces for this currency, extracted by formatting zero and slicing
// around the digit — so compact amounts stay visually consistent with
// full ones instead of falling back to our own CURRENCIES symbol table
// (which can disagree with the device locale, e.g. "₹" vs "Rs").
function currencyPrefixAndSuffix(code: string): { prefix: string; suffix: string } {
  const zero = formatCurrency(0, code);
  const digitIndex = zero.search(/\d/);
  if (digitIndex === -1) return { prefix: '', suffix: '' };
  return { prefix: zero.slice(0, digitIndex), suffix: zero.slice(digitIndex + 1) };
}

// Abbreviates amounts of 1M+ to "1.2M" / "3B" so large wedding budgets
// don't blow out summary cards with a wall of digits. Amounts under a
// million are left as the normal, fully-spelled-out formatCurrency output.
export function formatCurrencyCompact(amount: number, code: string): string {
  const abs = Math.abs(amount);
  if (abs < 1_000_000) return formatCurrency(amount, code);

  const isBillion = abs >= 1_000_000_000;
  const divisor = isBillion ? 1_000_000_000 : 1_000_000;
  const unit = isBillion ? 'B' : 'M';
  const scaled = abs / divisor;
  const rounded = scaled >= 100 ? Math.round(scaled) : Math.round(scaled * 10) / 10;

  const { prefix, suffix } = currencyPrefixAndSuffix(code);
  const sign = amount < 0 ? '-' : '';
  return `${sign}${prefix}${rounded}${unit}${suffix}`;
}

// ISO 3166-1 alpha-2 country code -> ISO 4217 currency code, for the
// "detect from my location" option. Covers the countries most likely to
// come back from reverse geocoding for this app's audience; anything
// unmapped falls back to USD rather than failing the detection flow.
export const COUNTRY_TO_CURRENCY: Record<string, string> = {
  US: 'USD', CA: 'CAD', MX: 'MXN',
  GB: 'GBP', IE: 'EUR',
  DE: 'EUR', FR: 'EUR', ES: 'EUR', IT: 'EUR', PT: 'EUR', NL: 'EUR', BE: 'EUR',
  AT: 'EUR', GR: 'EUR', FI: 'EUR', LU: 'EUR', SK: 'EUR', SI: 'EUR', EE: 'EUR',
  LV: 'EUR', LT: 'EUR', CY: 'EUR', MT: 'EUR', HR: 'EUR',
  SE: 'SEK', NO: 'NOK', DK: 'DKK', PL: 'PLN', CH: 'CHF', TR: 'TRY', RU: 'RUB',
  IN: 'INR', PK: 'PKR', BD: 'BDT', LK: 'INR', NP: 'INR',
  CN: 'CNY', JP: 'JPY', KR: 'KRW', HK: 'HKD', SG: 'SGD', MY: 'MYR',
  TH: 'THB', PH: 'PHP', ID: 'IDR', VN: 'USD',
  AU: 'AUD', NZ: 'NZD',
  ZA: 'ZAR', NG: 'NGN', EG: 'EGP',
  AE: 'AED', SA: 'SAR', QA: 'AED', KW: 'AED', BH: 'AED', OM: 'AED',
  BR: 'BRL', AR: 'USD', CL: 'USD', CO: 'USD', PE: 'USD',
};

export function currencyForCountryCode(countryCode: string | null | undefined): string {
  if (!countryCode) return 'USD';
  return COUNTRY_TO_CURRENCY[countryCode.toUpperCase()] ?? 'USD';
}
