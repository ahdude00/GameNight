const ABC = 'abcdefghijkmnpqrstuvwxyz23456789';

/** Tahmin edilemeyen rastgele kimlik (karakter başına 5 bit). */
export function randomId(length: number): string {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(bytes, (b) => ABC[b & 31]).join('');
}
