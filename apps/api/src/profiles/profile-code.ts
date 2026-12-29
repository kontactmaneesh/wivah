import { randomBytes } from 'node:crypto';

export function createProfileCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = randomBytes(6);
  return `WV-${Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join('')}`;
}
