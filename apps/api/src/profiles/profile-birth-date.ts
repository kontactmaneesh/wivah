import { BadRequestException } from '@nestjs/common';

export function parseAndValidateBirthDate(dateValue: string) {
  const date = new Date(`${dateValue}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== dateValue) {
    throw new BadRequestException('Enter a valid date of birth');
  }

  const today = new Date();
  const minimumBirthDate = new Date(Date.UTC(today.getUTCFullYear() - 18, today.getUTCMonth(), today.getUTCDate()));
  if (minimumBirthDate.getUTCMonth() !== today.getUTCMonth()) minimumBirthDate.setUTCDate(0);
  if (date > minimumBirthDate) {
    throw new BadRequestException('Profile subjects must be at least 18 years old');
  }
  return date;
}
