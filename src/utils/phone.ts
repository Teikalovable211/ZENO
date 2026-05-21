/** Solomon Islands default country calling code */
export const DEFAULT_COUNTRY_CODE = "+677";

/**
 * Normalizes a local or international phone number to E.164 for Supabase Auth.
 * Examples: "7123456" → "+6777123456", "+6777123456" → "+6777123456"
 */
export function toE164(phone: string, countryCode = DEFAULT_COUNTRY_CODE): string {
  const digits = phone.replace(/\D/g, "");

  if (phone.trim().startsWith("+")) {
    return `+${digits}`;
  }

  const codeDigits = countryCode.replace(/\D/g, "");
  if (digits.startsWith(codeDigits)) {
    return `+${digits}`;
  }

  return `${countryCode}${digits}`;
}

export function isValidE164(phone: string): boolean {
  return /^\+[1-9]\d{6,14}$/.test(phone);
}
