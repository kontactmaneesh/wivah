import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
  SetMetadata,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { SessionMethod, SessionStatus, UserRoleName, UserStatus } from '@prisma/client';
import type { Request } from 'express';
import { createHash, timingSafeEqual } from 'node:crypto';
import { PrismaService } from '../database/prisma.service';
import { ALLOW_PASSWORD_PILOT, PasswordPilotGuard } from './password-pilot.guard';
import { SESSION_IDLE_MS } from './session-data';

export type AuthenticatedRequest = Request & {
  authenticatedUserId: string;
  authenticatedSessionId: string;
  sessionMethod: SessionMethod;
};

const MEMBER_ONLY = Symbol('memberOnly');
export const MemberOnly = () => SetMetadata(MEMBER_ONLY, true);

@Injectable()
export class SessionAuthGuard implements CanActivate {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly reflector: Reflector,
    private readonly passwordPilot: PasswordPilotGuard,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method.toUpperCase())) {
      this.assertSameOrigin(request);
      const cookieToken = readCookie(request.headers.cookie, 'wivah_csrf');
      const headerToken = request.get('x-csrf-token');
      if (!cookieToken || !headerToken || !constantTimeEquals(cookieToken, headerToken)) {
        throw new ForbiddenException('CSRF validation failed');
      }
    }

    const token = readSessionCookie(request.headers.cookie);
    if (!token) throw new UnauthorizedException('Authentication required');

    const now = new Date();
    const secretHash = createHash('sha256').update(token).digest('hex');
    const session = await this.prisma.session.findUnique({
      where: { secretHash },
      select: {
        id: true,
        method: true,
        credentialVersion: true,
        status: true,
        idleExpiresAt: true,
        absoluteExpiresAt: true,
        user: { select: { id: true, status: true, emailVerifiedAt: true, credentialVersion: true, roles: { select: { role: true } } } },
      },
    });

    if (
      !session ||
      session.status !== SessionStatus.ACTIVE ||
      session.idleExpiresAt <= now ||
      session.absoluteExpiresAt <= now ||
      session.user.status !== UserStatus.ACTIVE ||
      session.credentialVersion !== session.user.credentialVersion ||
      (session.method === SessionMethod.EMAIL_OTP && session.user.emailVerifiedAt === null)
    ) {
      if (session?.status === SessionStatus.ACTIVE) {
        await this.prisma.session.updateMany({
          where: { id: session.id, status: SessionStatus.ACTIVE },
          data: { status: SessionStatus.REVOKED, revokedAt: now },
        });
      }
      throw new UnauthorizedException('Authentication required');
    }

    if (session.method === SessionMethod.PASSWORD || this.reflector.getAllAndOverride<boolean>(
      MEMBER_ONLY, [context.getHandler(), context.getClass()],
    )) {
      const roles = session.user.roles.map(({ role }) => role);
      if (!roles.includes(UserRoleName.MEMBER) || roles.includes(UserRoleName.ADMIN)) {
        throw new ForbiddenException('This action is unavailable to this account');
      }
    }

    if (session.method === SessionMethod.PASSWORD_PILOT) {
      if (!this.passwordPilot.allows(request)) throw new UnauthorizedException('Authentication required');
      const allowed = this.reflector.getAllAndOverride<boolean>(ALLOW_PASSWORD_PILOT, [context.getHandler(), context.getClass()]);
      const roles = session.user.roles.map(({ role }) => role);
      if (!allowed || !roles.includes(UserRoleName.MEMBER) || roles.includes(UserRoleName.ADMIN)) {
        throw new ForbiddenException('This action is unavailable in the local pilot');
      }
    }

    if (session.method === SessionMethod.ADMIN_PASSWORD_PILOT) {
      throw new ForbiddenException('Admin sessions cannot access member endpoints');
    }

    const idleExpiresAt = new Date(Math.min(
      now.getTime() + SESSION_IDLE_MS,
      session.absoluteExpiresAt.getTime(),
    ));
    const updated = await this.prisma.session.updateMany({
      where: {
        id: session.id,
        status: SessionStatus.ACTIVE,
        idleExpiresAt: { gt: now },
        absoluteExpiresAt: { gt: now },
      },
      data: { lastSeenAt: now, idleExpiresAt },
    });
    if (updated.count !== 1) throw new UnauthorizedException('Authentication required');

    request.authenticatedUserId = session.user.id;
    request.authenticatedSessionId = session.id;
    request.sessionMethod = session.method;
    return true;
  }

  private assertSameOrigin(request: Request) {
    const configuredOrigin = this.config.get<string>('WEB_ORIGIN') ?? 'http://127.0.0.1:5173';
    const expectedOrigin = new URL(configuredOrigin).origin;
    let requestOrigin = request.get('origin');
    if (!requestOrigin) {
      const referer = request.get('referer');
      if (referer) {
        try {
          requestOrigin = new URL(referer).origin;
        } catch {
          requestOrigin = undefined;
        }
      }
    }

    if (!requestOrigin || requestOrigin !== expectedOrigin) {
      throw new ForbiddenException('Request origin is not allowed');
    }
  }
}

function readSessionCookie(cookieHeader?: string): string | undefined {
  return readCookie(cookieHeader, 'wivah_session');
}

export function readCookie(cookieHeader: string | undefined, name: string): string | undefined {
  const prefix = `${name}=`;
  const cookie = cookieHeader?.split(';').map((part) => part.trim())
    .find((part) => part.startsWith(prefix));
  if (!cookie) return undefined;

  try {
    return decodeURIComponent(cookie.slice(prefix.length)) || undefined;
  } catch {
    return undefined;
  }
}

function constantTimeEquals(leftValue: string, rightValue: string) {
  const left = Buffer.from(leftValue);
  const right = Buffer.from(rightValue);
  return left.length === right.length && timingSafeEqual(left, right);
}
