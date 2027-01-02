import { CredentialWriteGuard } from './credential-write.guard';
import { Body, Controller, ForbiddenException, Header, HttpCode, HttpStatus, Post, Req, Res, UseGuards } from '@nestjs/common';
import type { Request, Response } from 'express';
import { EmailChangeDto, PasswordLoginDto, PasswordProofDto, VerifiedRegistrationDto } from './password-auth.dto';
import { PasswordAuthService } from './password-auth.service';
import { PasswordRateLimitError } from './password-rate-limit.service';
import { readCookie } from './session-auth.guard';
import { SessionAuthGuard, type AuthenticatedRequest } from './session-auth.guard';
import { normalizeIp, setSessionCookie } from './session-data';
import { AuthService } from './auth.service';
import { OtpPurpose } from '@prisma/client';
import { ConfigService } from '@nestjs/config';

@Controller('auth/member')
export class MemberAuthenticationController {
  constructor(private readonly auth: PasswordAuthService, private readonly config: ConfigService, private readonly otp: AuthService) {}

  @Post('register')
  @UseGuards(CredentialWriteGuard)
  @HttpCode(HttpStatus.CREATED)
  @Header('Cache-Control', 'no-store')
  async register(@Body() body: VerifiedRegistrationDto, @Req() request: Request, @Res({ passthrough: true }) response: Response) {
    this.assertOrigin(request);
    try {
      const token = await this.auth.registerVerified(body, readCookie(request.headers.cookie, 'wivah_auth_proof') ?? '', clientInfo(request));
      response.clearCookie('wivah_auth_proof', { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/api/v1/auth' });
      setSessionCookie(response, token);
      return { data: { authenticated: true }, meta: {} };
    } catch (error) {
      if (error instanceof PasswordRateLimitError) response.setHeader('Retry-After', error.retryAfter);
      throw error;
    }
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  async login(@Body() body: PasswordLoginDto, @Req() request: Request, @Res({ passthrough: true }) response: Response) {
    this.assertOrigin(request);
    try {
      setSessionCookie(response, await this.auth.memberLogin(body, clientInfo(request)));
      return { data: { authenticated: true }, meta: {} };
    } catch (error) {
      if (error instanceof PasswordRateLimitError) response.setHeader('Retry-After', error.retryAfter);
      throw error;
    }
  }

  @Post('enroll')
  @UseGuards(CredentialWriteGuard)
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  async enroll(@Body() body: PasswordProofDto, @Req() request: Request, @Res({ passthrough: true }) response: Response) {
    this.assertOrigin(request);
    await this.auth.completePasswordProof(readCookie(request.headers.cookie, 'wivah_auth_proof') ?? '', body.password, 'ENROLLMENT');
    response.clearCookie('wivah_auth_proof', { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/api/v1/auth' });
    return { data: { completed: true }, meta: {} };
  }

  @Post('recover')
  @UseGuards(CredentialWriteGuard)
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  async recover(@Body() body: PasswordProofDto, @Req() request: Request, @Res({ passthrough: true }) response: Response) {
    this.assertOrigin(request);
    await this.auth.completePasswordProof(readCookie(request.headers.cookie, 'wivah_auth_proof') ?? '', body.password, 'RECOVERY');
    response.clearCookie('wivah_auth_proof', { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/api/v1/auth' });
    return { data: { completed: true }, meta: {} };
  }

  @Post('email/request')
  @UseGuards(CredentialWriteGuard)
  @HttpCode(HttpStatus.ACCEPTED)
  @UseGuards(SessionAuthGuard)
  @Header('Cache-Control', 'no-store')
  async requestEmailChange(@Body() body: EmailChangeDto, @Req() request: AuthenticatedRequest) {
    const email = body.email.trim().toLowerCase();
    await this.auth.verifyCurrentPassword(request.authenticatedUserId, body.currentPassword);
    const result = await this.otp.requestOtp(email, OtpPurpose.EMAIL_CHANGE, normalizeIp(request.ip ?? request.socket.remoteAddress), request.authenticatedUserId);
    return { data: { message: 'If this address can be verified, a code will be sent.' }, meta: result.meta };
  }

  @Post('email/confirm')
  @UseGuards(CredentialWriteGuard)
  @HttpCode(HttpStatus.OK)
  @UseGuards(SessionAuthGuard)
  @Header('Cache-Control', 'no-store')
  async confirmEmailChange(@Req() request: AuthenticatedRequest, @Res({ passthrough: true }) response: Response) {
    await this.auth.completeEmailChange(readCookie(request.headers.cookie, 'wivah_auth_proof') ?? '', request.authenticatedUserId);
    response.clearCookie('wivah_auth_proof', { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/api/v1/auth' });
    return { data: { verified: true }, meta: {} };
  }

  private assertOrigin(request: Request) {
    const origin = request.get('origin');
    const expected = new URL(this.config.get<string>('WEB_ORIGIN') ?? 'http://127.0.0.1:5173').origin;
    if (origin !== expected) throw new ForbiddenException('Request origin is not allowed');
  }
}

function clientInfo(request: Request) {
  return { requestIp: normalizeIp(request.ip ?? request.socket.remoteAddress) ?? 'unknown', userAgent: request.get('user-agent') };
}
