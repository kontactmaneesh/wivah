import { CredentialWriteGuard } from './credential-write.guard';
import { Body, Controller, Get, Header, HttpCode, HttpStatus, Post, Req, Res, UseGuards } from '@nestjs/common';
import type { Request, Response } from 'express';
import { PasswordLoginDto, PasswordRegisterDto } from './password-auth.dto';
import { PasswordAuthService, PASSWORD_PILOT_POLICY } from './password-auth.service';
import { PasswordPilotGuard } from './password-pilot.guard';
import { PasswordRateLimitError } from './password-rate-limit.service';
import { normalizeIp, setSessionCookie } from './session-data';

@Controller('auth')
@UseGuards(PasswordPilotGuard)
export class PasswordAuthController {
  constructor(private readonly auth: PasswordAuthService) {}

  @Get('password-pilot')
  @Header('Cache-Control', 'no-store')
  status() {
    return { data: { enabled: true, ...PASSWORD_PILOT_POLICY }, meta: {} };
  }

  @Post('register')
  @UseGuards(CredentialWriteGuard)
  @Header('Cache-Control', 'no-store')
  register(@Body() body: PasswordRegisterDto, @Req() request: Request, @Res({ passthrough: true }) response: Response) {
    return this.finish(this.auth.register(body, clientInfo(request)), response);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  login(@Body() body: PasswordLoginDto, @Req() request: Request, @Res({ passthrough: true }) response: Response) {
    return this.finish(this.auth.login(body, clientInfo(request)), response);
  }

  private async finish(token: Promise<string>, response: Response) {
    try {
      setSessionCookie(response, await token);
      return { data: { authenticated: true }, meta: {} };
    } catch (error) {
      if (error instanceof PasswordRateLimitError) response.setHeader('Retry-After', error.retryAfter);
      throw error;
    }
  }
}

function clientInfo(request: Request) {
  return { requestIp: normalizeIp(request.ip ?? request.socket.remoteAddress) ?? 'unknown', userAgent: request.get('user-agent') };
}
