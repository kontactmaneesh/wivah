import { Prisma, SessionMethod } from '@prisma/client';
import { createHash, randomBytes } from 'node:crypto';
import type { Response } from 'express';

export const SESSION_IDLE_MS = 30 * 60_000;
export const SESSION_ABSOLUTE_MS = 7 * 24 * 60 * 60_000;

export function normalizeIp(ip?: string) {
  return ip?.replace(/^::ffff:/, '').slice(0, 45);
}

export async function createSession(
  tx: Prisma.TransactionClient,
  userId: string,
  method: SessionMethod,
  request: { requestIp?: string; userAgent?: string },
) {
  const token = randomBytes(32).toString('base64url');
  const now = new Date();
  const user = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { credentialVersion: true } });
  await tx.session.create({
    data: {
      userId,
      method,
      credentialVersion: user.credentialVersion,
      secretHash: createHash('sha256').update(token).digest('hex'),
      userAgent: request.userAgent?.slice(0, 512),
      ipAddress: normalizeIp(request.requestIp),
      lastSeenAt: now,
      idleExpiresAt: new Date(now.getTime() + SESSION_IDLE_MS),
      absoluteExpiresAt: new Date(now.getTime() + SESSION_ABSOLUTE_MS),
    },
  });
  return token;
}

function cookieOptions(httpOnly: boolean) {
  return { httpOnly, secure: process.env.NODE_ENV === 'production', sameSite: 'lax' as const, path: '/' };
}

export function setSessionCookie(response: Response, token: string) {
  response.clearCookie('wivah_csrf', cookieOptions(false));
  response.cookie('wivah_session', token, { ...cookieOptions(true), maxAge: SESSION_ABSOLUTE_MS });
}

export function clearSessionCookies(response: Response) {
  response.clearCookie('wivah_session', cookieOptions(true));
  response.clearCookie('wivah_csrf', cookieOptions(false));
}
