export const INTEREST_WITHDRAWAL_COOLDOWN_MS = 72 * 60 * 60_000;

export function interestResendAvailableAt(withdrawnAt: Date): Date {
  return new Date(withdrawnAt.getTime() + INTEREST_WITHDRAWAL_COOLDOWN_MS);
}

export function isInterestCooldownActive(withdrawnAt: Date, now: Date): boolean {
  return now.getTime() < interestResendAvailableAt(withdrawnAt).getTime();
}
