export function normalizeNationalId(value: string): string {
  return value.replace(/\D/g, "");
}

export function isValidIsraeliNationalId(value: string): boolean {
  const digits = normalizeNationalId(value);
  if (!/^\d{9}$/.test(digits)) return false;
  let sum = 0;
  for (let i = 0; i < 9; i += 1) {
    let n = Number(digits[i]) * ((i % 2) + 1);
    if (n > 9) n -= 9;
    sum += n;
  }
  return sum % 10 === 0;
}
