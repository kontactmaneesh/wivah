import { BadRequestException, ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { AuthenticationProofPurpose, PasswordAuthOperation, Prisma, ProfileGender, SessionMethod, SessionStatus, UserRoleName, UserStatus } from '@prisma/client';
import { dictionary } from '@zxcvbn-ts/language-common';
import { argon2id, hash, verify } from 'argon2';
import { isEmail } from 'class-validator';
import { parsePhoneNumberFromString } from 'libphonenumber-js/max';
import { createHash, randomBytes } from 'node:crypto';
import { PrismaService } from '../database/prisma.service';
import { parseAndValidateBirthDate } from '../profiles/profile-birth-date';
import { createProfileCode } from '../profiles/profile-code';
import type { PasswordLoginDto, PasswordProofDto, PasswordRegisterDto, VerifiedRegistrationDto } from './password-auth.dto';
import { PasswordRateLimitService } from './password-rate-limit.service';
import { createSession } from './session-data';
import { OutboxPayloadCipher } from '../email/outbox-payload-cipher.service';
import { EmailDeliveryService } from '../email/email-delivery.service';

const hashOptions = { type: argon2id, memoryCost: 19_456, timeCost: 2, parallelism: 1 } as const;
export const PASSWORD_PILOT_POLICY = { minPasswordLength: 5, maxPasswordLength: 128 } as const;
export const MEMBER_PASSWORD_POLICY = { minPasswordLength: 10, maxPasswordLength: 128 } as const;
const commonPasswords = new Set(dictionary['passwords-common'].map((password) => password.normalize('NFC').toLowerCase()));
const duplicateMessage = 'We could not create an account with these details. If you already have an account, sign in.';
const loginMessage = 'Could not sign in with those details.';

type Client = { requestIp: string; userAgent?: string };

@Injectable()
export class PasswordAuthService {
  private dummyHash?: Promise<string>;

  constructor(
    private readonly prisma: PrismaService,
    private readonly limits: PasswordRateLimitService,
    private readonly outboxCipher: OutboxPayloadCipher,
    private readonly emailDelivery: EmailDeliveryService,
  ) {}

  async registerVerified(input: VerifiedRegistrationDto, proofToken: string, client: Client) {
    const email = input.email.trim().toLowerCase();
    const password = normalizePassword(input.password);
    if (!isMemberPasswordLength(password) || commonPasswords.has(password.toLowerCase())) {
      throw new BadRequestException('Choose a password with 10 to 128 characters that is not commonly used.');
    }
    const dateOfBirth = parseAndValidateBirthDate(input.signupProfile.dateOfBirth);
    await this.limits.consume(PasswordAuthOperation.REGISTER, `email:${email}`, client.requestIp);
    const passwordHash = await hash(password, hashOptions);
    const proofHash = createHash('sha256').update(proofToken).digest('hex');
    try {
      return await this.prisma.$transaction(async (tx) => {
        const now = new Date();
        const proof = await tx.authenticationProof.findUnique({ where: { verifierHash: proofHash } });
        if (!proof || proof.purpose !== AuthenticationProofPurpose.SIGNUP || proof.email !== email || proof.consumedAt || proof.revokedAt || proof.expiresAt <= now) {
          throw new UnauthorizedException('Registration verification expired. Request a new code.');
        }
        const consumed = await tx.authenticationProof.updateMany({ where: { id: proof.id, consumedAt: null, revokedAt: null, expiresAt: { gt: now } }, data: { consumedAt: now } });
        if (consumed.count !== 1) throw new UnauthorizedException('Registration verification expired. Request a new code.');
        const user = await tx.user.create({ data: { email, emailVerifiedAt: now, mobileNumber: input.mobileNumber ? normalizeMobile(input.mobileNumber) : undefined, passwordHash, status: UserStatus.ACTIVE, roles: { create: [{ role: UserRoleName.MEMBER }] } }, select: { id: true } });
        await tx.profile.create({ data: { profileCode: createProfileCode(), createdByUserId: user.id, revisions: { create: { revisionNumber: 1, displayName: input.signupProfile.displayName.trim(), gender: input.signupProfile.gender, genderDescription: input.signupProfile.genderDescription?.trim() ?? null, dateOfBirth } } } });
        return createSession(tx, user.id, SessionMethod.PASSWORD, client);
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') throw new BadRequestException(duplicateMessage);
      throw error;
    }
  }

  async memberLogin(input: PasswordLoginDto, client: Client) {
    const contact = normalizeContact(input);
    await this.limits.consume(PasswordAuthOperation.LOGIN, contact.key, client.requestIp);
    const user = await this.prisma.user.findUnique({ where: contact.where, select: { id: true, status: true, passwordHash: true, roles: { select: { role: true } } } });
    const password = normalizePassword(input.password);
    const dummyHash = await (this.dummyHash ??= hash(randomBytes(32), hashOptions));
    const matches = await verify(user?.passwordHash ?? dummyHash, password);
    if (!matches || !user?.passwordHash || user.status !== UserStatus.ACTIVE || !user.roles.some(({ role }) => role === UserRoleName.MEMBER) || user.roles.some(({ role }) => role === UserRoleName.ADMIN)) throw new UnauthorizedException(loginMessage);
    return createSession(this.prisma, user.id, SessionMethod.PASSWORD, client);
  }

  async verifyCurrentPassword(userId: string, passwordInput: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { status: true, passwordHash: true, roles: { select: { role: true } } } });
    if (!user || user.status !== UserStatus.ACTIVE || !user.roles.some(({ role }) => role === UserRoleName.MEMBER) || user.roles.some(({ role }) => role === UserRoleName.ADMIN) || !user.passwordHash || !(await verify(user.passwordHash, normalizePassword(passwordInput)))) {
      throw new UnauthorizedException('Could not verify your current password.');
    }
  }

  async completePasswordProof(proofToken: string, passwordInput: PasswordProofDto['password'], purpose: 'ENROLLMENT' | 'RECOVERY') {
    const password = normalizePassword(passwordInput);
    if (!isMemberPasswordLength(password) || commonPasswords.has(password.toLowerCase())) throw new BadRequestException('Choose a password with 10 to 128 characters that is not commonly used.');
    const passwordHash = await hash(password, hashOptions);
    const verifierHash = createHash('sha256').update(proofToken).digest('hex');
    const noticeDeliveryId = await this.prisma.$transaction(async (tx) => {
      const now = new Date();
      const proof = await tx.authenticationProof.findUnique({ where: { verifierHash }, include: { user: { select: { id: true, status: true, passwordHash: true, email: true, emailVerifiedAt: true, roles: { select: { role: true } } } } } });
      const requiredPurpose = purpose === 'ENROLLMENT' ? AuthenticationProofPurpose.ENROLLMENT : AuthenticationProofPurpose.RECOVERY;
      const eligible = proof?.user && proof.user.status === UserStatus.ACTIVE && proof.user.email === proof.email && proof.user.emailVerifiedAt && proof.user.roles.some((role) => role.role === UserRoleName.MEMBER) && !proof.user.roles.some((role) => role.role === UserRoleName.ADMIN) && (purpose === 'ENROLLMENT' ? !proof.user.passwordHash : Boolean(proof.user.passwordHash));
      if (!proof || !eligible || proof.purpose !== requiredPurpose || proof.consumedAt || proof.revokedAt || proof.expiresAt <= now) throw new UnauthorizedException('This password request is invalid or expired.');
      const consumed = await tx.authenticationProof.updateMany({ where: { id: proof.id, consumedAt: null, revokedAt: null, expiresAt: { gt: now } }, data: { consumedAt: now } });
      if (consumed.count !== 1) throw new UnauthorizedException('This password request is invalid or expired.');
      await tx.user.update({ where: { id: proof.user!.id }, data: { passwordHash, ...(purpose === 'RECOVERY' ? { credentialVersion: { increment: 1 } } : {}) } });
      let deliveryId: string | undefined;
      if (purpose === 'RECOVERY') {
        await tx.session.updateMany({ where: { userId: proof.user!.id, status: SessionStatus.ACTIVE }, data: { status: SessionStatus.REVOKED, revokedAt: now } });
        const notice = this.outboxCipher.encrypt({
          to: proof.user!.email!,
          subject: 'Your Wivaah password was changed',
          text: 'The password for your Wivaah account was changed. All existing sessions were signed out. If you did not make this change, contact Wivaah support immediately.',
          html: '<p>The password for your Wivaah account was changed. All existing sessions were signed out.</p><p>If you did not make this change, contact Wivaah support immediately.</p>',
        });
        const delivery = await tx.emailDelivery.create({ data: {
          challengeId: null,
          idempotencyKey: randomBytes(24).toString('base64url'),
          status: 'QUEUED',
          encryptedPayload: new Uint8Array(notice.ciphertext),
          payloadKeyVersion: notice.version,
        } });
        deliveryId = delivery.id;
      }
      await tx.authenticationProof.updateMany({ where: { userId: proof.user!.id, purpose: requiredPurpose, id: { not: proof.id }, consumedAt: null }, data: { revokedAt: now } });
      return deliveryId;
    });
    if (noticeDeliveryId) await this.emailDelivery.dispatchAfterCommit(noticeDeliveryId);
  }

  async completeEmailChange(proofToken: string, userId: string) {
    const verifierHash = createHash('sha256').update(proofToken).digest('hex');
    try {
      return await this.prisma.$transaction(async (tx) => {
      const now = new Date();
      const proof = await tx.authenticationProof.findUnique({ where: { verifierHash }, include: { user: { select: { status: true, roles: { select: { role: true } } } } } });
      if (!proof || proof.purpose !== AuthenticationProofPurpose.EMAIL_CHANGE || proof.userId !== userId || proof.consumedAt || proof.revokedAt || proof.expiresAt <= now || proof.user?.status !== UserStatus.ACTIVE || !proof.user.roles.some(({ role }) => role === UserRoleName.MEMBER) || proof.user.roles.some(({ role }) => role === UserRoleName.ADMIN)) throw new UnauthorizedException('Email verification is invalid or expired.');
      const consumed = await tx.authenticationProof.updateMany({ where: { id: proof.id, userId, consumedAt: null, revokedAt: null, expiresAt: { gt: now } }, data: { consumedAt: now } });
      if (consumed.count !== 1) throw new UnauthorizedException('Email verification is invalid or expired.');
      await tx.user.update({ where: { id: userId }, data: { email: proof.email, emailVerifiedAt: now } });
      await tx.authenticationProof.updateMany({ where: { userId, purpose: AuthenticationProofPurpose.EMAIL_CHANGE, id: { not: proof.id }, consumedAt: null }, data: { revokedAt: now } });
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('This email address cannot be verified for the account.');
      }
      throw error;
    }
  }

  async register(input: PasswordRegisterDto, client: Client) {
    const contact = normalizeContact(input);
    await this.limits.consume(PasswordAuthOperation.REGISTER, contact.key, client.requestIp, true);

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
    await this.limits.consume(PasswordAuthOperation.LOGIN, contact.key, client.requestIp, true);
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

function isMemberPasswordLength(password: string) {
  const length = Array.from(password).length;
  return length >= MEMBER_PASSWORD_POLICY.minPasswordLength && length <= MEMBER_PASSWORD_POLICY.maxPasswordLength;
}

function normalizeMobile(value: string) {
  const phone = parsePhoneNumberFromString(value.trim(), { defaultCountry: 'IN', extract: false });
  if (phone?.country !== 'IN' || phone.ext || !phone.isValid() || phone.getType() !== 'MOBILE') throw new BadRequestException('Enter a valid India mobile number.');
  return phone.number;
}
