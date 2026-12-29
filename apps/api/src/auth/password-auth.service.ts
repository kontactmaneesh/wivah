import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { PasswordAuthOperation, Prisma, ProfileGender, SessionMethod, UserRoleName, UserStatus } from '@prisma/client';
import { dictionary } from '@zxcvbn-ts/language-common';
import { argon2id, hash, verify } from 'argon2';
import { isEmail } from 'class-validator';
import { parsePhoneNumberFromString } from 'libphonenumber-js/max';
import { randomBytes } from 'node:crypto';
import { PrismaService } from '../database/prisma.service';
import { parseAndValidateBirthDate } from '../profiles/profile-birth-date';
import { createProfileCode } from '../profiles/profile-code';
import type { PasswordLoginDto, PasswordRegisterDto } from './password-auth.dto';
import { PasswordRateLimitService } from './password-rate-limit.service';
import { createSession } from './session-data';

const hashOptions = { type: argon2id, memoryCost: 19_456, timeCost: 2, parallelism: 1 } as const;
export const PASSWORD_PILOT_POLICY = { minPasswordLength: 5, maxPasswordLength: 128 } as const;
const commonPasswords = new Set(dictionary['passwords-common'].map((password) => password.normalize('NFC').toLowerCase()));
const duplicateMessage = 'We could not create an account with these details. If you already have an account, sign in.';
const loginMessage = 'Could not sign in with those details.';

type Client = { requestIp: string; userAgent?: string };

@Injectable()
export class PasswordAuthService {
  private dummyHash?: Promise<string>;

  constructor(private readonly prisma: PrismaService, private readonly limits: PasswordRateLimitService) {}

  async register(input: PasswordRegisterDto, client: Client) {
    const contact = normalizeContact(input);
    await this.limits.consume(PasswordAuthOperation.REGISTER, contact.key, client.requestIp);

    const password = normalizePassword(input.password);
    if (!isValidLength(password)) {
      const { minPasswordLength, maxPasswordLength } = PASSWORD_PILOT_POLICY;
      throw new BadRequestException(`Use a password with ${minPasswordLength} to ${maxPasswordLength} characters.`);
    }
    if (commonPasswords.has(password.toLowerCase())) {
      throw new BadRequestException('Choose a less common password. Try a longer passphrase.');
    }

    const profile = input.signupProfile;
    const dateOfBirth = parseAndValidateBirthDate(profile.dateOfBirth);
    const passwordHash = await hash(password, hashOptions);

    try {
      return await this.prisma.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: {
            ...contact.where,
            status: UserStatus.ACTIVE,
            passwordHash,
            roles: { create: { role: UserRoleName.MEMBER } },
          },
          select: { id: true },
        });
        await tx.profile.create({
          data: {
            profileCode: createProfileCode(),
            createdByUserId: user.id,
            revisions: {
              create: {
                revisionNumber: 1,
                displayName: profile.displayName,
                gender: profile.gender,
                genderDescription: profile.gender === ProfileGender.SELF_DESCRIBED ? profile.genderDescription : null,
                dateOfBirth,
              },
            },
          },
        });
        return createSession(tx, user.id, SessionMethod.PASSWORD_PILOT, client);
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new BadRequestException(duplicateMessage);
      }
      throw error;
    }
  }

  async login(input: PasswordLoginDto, client: Client) {
    const contact = normalizeContact(input);
    await this.limits.consume(PasswordAuthOperation.LOGIN, contact.key, client.requestIp);
    const password = normalizePassword(input.password);
    if (!isValidLength(password)) throw new UnauthorizedException(loginMessage);

    const user = await this.prisma.user.findUnique({
      where: contact.where,
      select: { id: true, status: true, passwordHash: true, roles: { select: { role: true } } },
    });
    const dummyHash = await (this.dummyHash ??= hash(randomBytes(32), hashOptions));
    const matches = await verify(user?.passwordHash ?? dummyHash, password);
    if (
      !matches || !user?.passwordHash || user.status !== UserStatus.ACTIVE ||
      !user.roles.some(({ role }) => role === UserRoleName.MEMBER) ||
      user.roles.some(({ role }) => role === UserRoleName.ADMIN)
    ) throw new UnauthorizedException(loginMessage);

    return createSession(this.prisma, user.id, SessionMethod.PASSWORD_PILOT, client);
  }
}

function normalizeContact({ email, mobileNumber }: PasswordLoginDto) {
  if (email !== undefined && mobileNumber === undefined) {
    const normalized = email.trim().toLowerCase();
    if (isEmail(normalized) && normalized.length <= 320) {
      return { key: `email:${normalized}`, where: { email: normalized } };
    }
    throw new BadRequestException('Enter a valid email address.');
  }
  if (mobileNumber !== undefined && email === undefined) {
    const phone = parsePhoneNumberFromString(mobileNumber.trim(), { defaultCountry: 'IN', extract: false });
    if (phone?.country === 'IN' && !phone.ext && phone.isValid() && phone.getType() === 'MOBILE') {
      return { key: `mobile:${phone.number}`, where: { mobileNumber: phone.number } };
    }
    throw new BadRequestException('Enter a valid India mobile number.');
  }
  throw new BadRequestException('Choose one email address or mobile number.');
}

function normalizePassword(password: string) {
  if (/[\uD800-\uDFFF]/u.test(password)) throw new BadRequestException('Enter a valid password.');
  return password.normalize('NFC');
}

function isValidLength(password: string) {
  const length = Array.from(password).length;
  const { minPasswordLength, maxPasswordLength } = PASSWORD_PILOT_POLICY;
  return length >= minPasswordLength && length <= maxPasswordLength;
}
