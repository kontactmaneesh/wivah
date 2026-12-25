import { Body, Controller, ForbiddenException, Get, Header, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post, Query, Req, Res, UseGuards } from '@nestjs/common';
import type { Request, Response } from 'express';
import { randomBytes } from 'node:crypto';
import { ConfigService } from '@nestjs/config';
import { AdminPilotGuard, assertLocalAdminPilot, type AdminRequest } from './admin-pilot.guard';
import { AdminDecisionDto, AdminLoginDto, AdminProfileQueryDto } from './admin.dto';
import { AdminService } from './admin.service';
import { clearSessionCookies, normalizeIp, SESSION_ABSOLUTE_MS, setSessionCookie } from '../auth/session-data';
import { readCookie } from '../auth/session-auth.guard';
import { PrismaService } from '../database/prisma.service';
import { PasswordRateLimitError } from '../auth/password-rate-limit.service';

@Controller('admin')
export class AdminController {
  constructor(private readonly admin: AdminService, private readonly prisma: PrismaService, private readonly config: ConfigService) {}

  @Post('auth/login')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  async login(@Body() body: AdminLoginDto, @Req() request: Request, @Res({ passthrough: true }) response: Response) {
    assertLocalAdminPilot(request, this.config);
    const origin = request.get('origin');
    const expectedOrigin = new URL(this.config.get('WEB_ORIGIN') ?? 'http://127.0.0.1:5173').origin;
    if (origin !== expectedOrigin) throw new ForbiddenException('Request origin is not allowed');
    try {
      const token = await this.admin.login(body.email, body.password, { requestIp: normalizeIp(request.socket.remoteAddress) ?? 'unknown', userAgent: request.get('user-agent') });
      setSessionCookie(response, token);
      response.cookie('wivah_csrf', randomBytes(32).toString('base64url'), { httpOnly: false, secure: false, sameSite: 'lax', path: '/', maxAge: SESSION_ABSOLUTE_MS });
      return { data: { authenticated: true }, meta: {} };
    } catch (error) {
      if (error instanceof PasswordRateLimitError) response.setHeader('Retry-After', String(error.retryAfter));
      throw error;
    }
  }

  @Get('auth/session')
  @UseGuards(AdminPilotGuard)
  @Header('Cache-Control', 'no-store')
  session() { return { data: { authenticated: true, role: 'ADMIN' }, meta: {} }; }

  @Get('auth/csrf')
  @UseGuards(AdminPilotGuard)
  @Header('Cache-Control', 'no-store')
  csrfToken(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    const token = readCookie(request.headers.cookie, 'wivah_csrf') ?? randomBytes(32).toString('base64url');
    response.cookie('wivah_csrf', token, { httpOnly: false, secure: false, sameSite: 'lax', path: '/', maxAge: SESSION_ABSOLUTE_MS });
    return { data: { csrfToken: token }, meta: {} };
  }

  @Post('auth/logout')
  @UseGuards(AdminPilotGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  logout(@Req() request: AdminRequest, @Res({ passthrough: true }) response: Response) {
    return this.prisma.session.update({ where: { id: request.authenticatedSessionId }, data: { status: 'REVOKED', revokedAt: new Date() } }).then(() => clearSessionCookies(response));
  }

  @Get('profiles')
  @UseGuards(AdminPilotGuard)
  @Header('Cache-Control', 'private, no-store')
  profiles(@Query() query: AdminProfileQueryDto) { return this.admin.queue(query); }

  @Get('profiles/:profileId')
  @UseGuards(AdminPilotGuard)
  @Header('Cache-Control', 'private, no-store')
  detail(@Param('profileId', new ParseUUIDPipe()) profileId: string) { return this.admin.detail(profileId); }

  @Get('profiles/:profileId/decisions')
  @UseGuards(AdminPilotGuard)
  @Header('Cache-Control', 'private, no-store')
  history(@Param('profileId', new ParseUUIDPipe()) profileId: string) { return this.admin.decisionHistory(profileId); }

  @Post('profiles/:profileId/decision')
  @UseGuards(AdminPilotGuard)
  @Header('Cache-Control', 'private, no-store')
  decide(@Req() request: AdminRequest, @Param('profileId', new ParseUUIDPipe()) profileId: string, @Body() body: AdminDecisionDto) {
    return this.admin.decide(profileId, request.authenticatedUserId, body);
  }
}
