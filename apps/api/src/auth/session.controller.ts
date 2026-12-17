import { Controller, Get, Header, HttpCode, HttpStatus, Post, Req, Res, UseGuards } from '@nestjs/common';
import { SessionMethod, SessionStatus } from '@prisma/client';
import type { Response } from 'express';
import { randomBytes } from 'node:crypto';
import { readCookie, SessionAuthGuard, type AuthenticatedRequest } from './session-auth.guard';
import { PrismaService } from '../database/prisma.service';
import { AllowPasswordPilot } from './password-pilot.guard';
import { clearSessionCookies, SESSION_ABSOLUTE_MS } from './session-data';

@Controller('auth')
@UseGuards(SessionAuthGuard)
@AllowPasswordPilot()
export class SessionController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('session')
  @Header('Cache-Control', 'no-store')
  session(@Req() request: AuthenticatedRequest) {
    return { data: { authenticated: true, passwordPilot: request.sessionMethod === SessionMethod.PASSWORD_PILOT }, meta: {} };
  }

  @Get('csrf')
  @Header('Cache-Control', 'no-store')
  csrfToken(@Req() request: AuthenticatedRequest, @Res({ passthrough: true }) response: Response) {
    const token = readCookie(request.headers.cookie, 'wivah_csrf')
      ?? randomBytes(32).toString('base64url');
    const production = process.env.NODE_ENV === 'production';
    response.cookie('wivah_csrf', token, {
      httpOnly: false,
      secure: production,
      sameSite: 'lax',
      path: '/',
      maxAge: SESSION_ABSOLUTE_MS,
    });
    return { data: { csrfToken: token }, meta: {} };
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  logout(@Req() request: AuthenticatedRequest, @Res({ passthrough: true }) response: Response) {
    return this.revoke(request, response, false);
  }

  @Post('logout-all')
  @HttpCode(HttpStatus.NO_CONTENT)
  logoutAll(@Req() request: AuthenticatedRequest, @Res({ passthrough: true }) response: Response) {
    return this.revoke(request, response, true);
  }

  private async revoke(request: AuthenticatedRequest, response: Response, allDevices: boolean) {
    await this.prisma.session.updateMany({
      where: {
        userId: request.authenticatedUserId,
        status: SessionStatus.ACTIVE,
        ...(allDevices ? {} : { id: request.authenticatedSessionId }),
      },
      data: { status: SessionStatus.REVOKED, revokedAt: new Date() },
    });
    clearSessionCookies(response);
  }
}
