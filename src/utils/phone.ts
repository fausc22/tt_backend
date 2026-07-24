export function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (!digits) return '';

  if (digits.startsWith('54') && digits.length >= 12) {
    return `+${digits}`;
  }
  if (digits.startsWith('0')) {
    return `+54${digits.slice(1)}`;
  }
  if (digits.length === 10) {
    return `+54${digits}`;
  }
  if (digits.length === 11 && digits.startsWith('15')) {
    return `+54${digits.slice(2)}`;
  }
  return digits.startsWith('+') ? phone.trim() : `+${digits}`;
}

/** Normaliza celulares argentinos a +549XXXXXXXXXX y rechaza números ambiguos. */
export function normalizeArMobile(phone: string): string | null {
  let digits = phone.replace(/\D/g, '');
  if (digits.startsWith('0054')) digits = digits.slice(4);
  else if (digits.startsWith('54')) digits = digits.slice(2);
  if (digits.startsWith('0')) digits = digits.slice(1);
  // Remove domestic mobile prefix 15 after 2–4 digit area codes.
  digits = digits.replace(/^(\d{2,4})15(\d{6,8})$/, '$1$2');
  if (digits.startsWith('9') && digits.length === 11) digits = digits.slice(1);
  if (digits.length !== 10 || /^0/.test(digits)) return null;
  return `+549${digits}`;
}
