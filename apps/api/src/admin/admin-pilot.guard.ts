import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SessionStatus, UserRoleName, UserStatus } from '@prisma/client';
import type { Request } from 'express';
import { createHash, timingSafeEqual } from 'node:crypto';
import { PrismaService } from '../database/prisma.service';
import { readCookie } from '../auth/session-auth.guard';

export type AdminRequest = Request & { authenticatedUserId: string; authenticatedSessionId: string };

@Injectable()
export class AdminPilotGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService, private readonly config: ConfigService) {}

  canActivate(context: ExecutionContext) {
    return this.authorize(context.switchToHttp().getRequest<AdminRequest>());
  }

  async authorize(request: AdminRequest) {
    assertLocalAdminPilot(request, this.config);
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method.toUpperCase())) {
      const origin = request.get('origin');
      const expected = new URL(this.config.get('WEB_ORIGIN') ?? 'http://127.0.0.1:5173').origin;
      const cookie = readCookie(request.headers.cookie, 'wivah_csrf');
      const header = request.get('x-csrf-token');
      if (!origin || origin !== expected || !cookie || !header || !equal(cookie, header)) {
        throw new ForbiddenException('CSRF validation failed');
      }
    }
    const token = readCookie(request.headers.cookie, 'wivah_session');
    if (!token) throw new UnauthorizedException('Authentication required');
    const now = new Date();
    const session = await this.prisma.session.findUnique({
      where: { secretHash: createHash('sha256').update(token).digest('hex') },
      select: { id: true, status: true, method: true, idleExpiresAt: true, absoluteExpiresAt: true,
        user: { select: { id: true, status: true, roles: { select: { role: true } } } } },
    });
    if (!session || session.status !== SessionStatus.ACTIVE || session.method !== 'ADMIN_PASSWORD_PILOT' ||
      session.idleExpiresAt <= now || session.absoluteExpiresAt <= now || session.user.status !== UserStatus.ACTIVE ||
      !session.user.roles.some((role) => role.role === UserRoleName.ADMIN)) {
      throw new UnauthorizedException('Authentication required');
    }
    request.authenticatedUserId = session.user.id;
    request.authenticatedSessionId = session.id;
    await this.prisma.session.update({ where: { id: session.id }, data: { lastSeenAt: now,
      idleExpiresAt: new Date(Math.min(now.getTime() + 30 * 60_000, session.absoluteExpiresAt.getTime())) } });
    return true;
  }
}

export function assertLocalAdminPilot(request: Request, config: ConfigService) {
  if (process.env.NODE_ENV !== 'development' || config.get('ADMIN_PILOT_ENABLED') !== 'true' ||
      !isLoopback(request.socket.remoteAddress) || !isLoopback(request.hostname)) {
    throw new ForbiddenException('Admin pilot is unavailable outside local development');
  }
}

function isLoopback(host?: string) {
  const normalized = host?.replace(/^\[|\]$/g, '').replace(/^::ffff:/, '').toLowerCase();
  return normalized === '127.0.0.1' || normalized === '::1' || normalized === 'localhost';
}

function equal(leftValue: string, rightValue: string) {
  const left = Buffer.from(leftValue); const right = Buffer.from(rightValue);
  return left.length === right.length && timingSafeEqual(left, right);
}
