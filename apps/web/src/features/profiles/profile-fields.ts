export const genderOptions = [
  ['WOMAN', 'Woman'], ['MAN', 'Man'], ['NON_BINARY', 'Non-binary'],
  ['SELF_DESCRIBED', 'Self-described'], ['PREFER_NOT_TO_SAY', 'Prefer not to say'],
] as const;

export function dateEighteenYearsAgo() {
  const date = new Date();
  const month = date.getUTCMonth();
  date.setUTCFullYear(date.getUTCFullYear() - 18);
  if (date.getUTCMonth() !== month) date.setUTCDate(0);
  return date.toISOString().slice(0, 10);
}
