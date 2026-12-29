/**
 * Format angka mentah (string/number) menjadi string ribuan Indonesia (contoh: 200000 -> "200.000").
 */
export function formatRibuanInput(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  const digits = String(value).replace(/\D/g, '');
  if (!digits) return '';
  const normalized = digits.replace(/^0+(?=\d)/, '');
  return normalized.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/**
 * Ambil string digit bersih dari input berformat ribuan (contoh: "200.000" -> "200000").
 */
export function parseRibuanInput(formatted: string): string {
  const digits = formatted.replace(/\D/g, '');
  if (!digits) return '';
  return digits.replace(/^0+(?=\d)/, '');
}
