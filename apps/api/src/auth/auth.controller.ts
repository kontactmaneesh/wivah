import { CredentialWriteGuard } from './credential-write.guard';
import {
  Body,
  Controller,
  UseGuards,
  ForbiddenException,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { OtpCryptoService } from './otp-crypto.service';
import { EmailOtpDto, VerifyOtpDto } from './otp.dto';
import { OtpPurpose } from '@prisma/client';

@Controller('auth/otp')
@UseGuards(CredentialWriteGuard)
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly config: ConfigService,
    private readonly otpCrypto: OtpCryptoService,
  ) {}

  @Post('request')
  @HttpCode(HttpStatus.ACCEPTED)
  requestOtp(@Body() body: EmailOtpDto, @Req() request: Request) {
    this.assertLocalOtpRequest(request);
    this.assertSupportedPurpose(body.purpose);
    return this.auth.requestOtp(
      body.email,
      body.purpose,
      request.ip ?? request.socket.remoteAddress,
    );
  }

  @Post('resend')
  @HttpCode(HttpStatus.ACCEPTED)
  resendOtp(@Body() body: EmailOtpDto, @Req() request: Request) {
    this.assertLocalOtpRequest(request);
    this.assertSupportedPurpose(body.purpose);
    return this.auth.resendOtp(
      body.email,
      body.purpose,
      request.ip ?? request.socket.remoteAddress,
    );
  }

  @Post('verify')
  @HttpCode(HttpStatus.OK)
  async verifyOtp(
    @Body() body: VerifyOtpDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    this.assertLocalOtpRequest(request);
    const result = await this.auth.verifyOtp(body, {
      requestIp: request.ip ?? request.socket.remoteAddress,
      userAgent: request.get('user-agent'),
    });
    if (result.proofToken) {
      response.cookie('wivah_auth_proof', result.proofToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/api/v1/auth',
        maxAge: 10 * 60_000,
      });
    }

    return { data: { authenticated: false, verified: true }, meta: {} };
  }

  private assertLocalOtpRequest(request: Request) {
    const origin = request.get('origin');
    const allowedOrigin = this.config.get<string>('WEB_ORIGIN') ?? 'http://127.0.0.1:5173';
    if (!origin || origin !== new URL(allowedOrigin).origin) {
      throw new ForbiddenException('Request origin is not allowed');
    }
    if (!this.otpCrypto.localCode) return;

    const remoteAddress = (request.socket.remoteAddress ?? '').replace(/^::ffff:/, '');
    const hostHeader = request.get('host') ?? '';
    const hostName = hostHeader.startsWith('[')
      ? hostHeader.slice(1, hostHeader.indexOf(']'))
      : hostHeader.split(':')[0];
    if (
      !['127.0.0.1', 'localhost', '::1'].includes(remoteAddress) ||
      !['127.0.0.1', 'localhost', '::1'].includes(hostName)
    ) {
      throw new ForbiddenException('The local development OTP is available only to this machine');
    }
  }

  private assertSupportedPurpose(purpose: OtpPurpose) {
    if (purpose === OtpPurpose.LOGIN || purpose === OtpPurpose.EMAIL_CHANGE) {
      throw new ForbiddenException('This authentication method is no longer available');
    }
  }
}
