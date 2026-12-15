import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { EmailOtpDto, VerifyOtpDto } from './otp.dto';

@Controller('auth/otp')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('request')
  @HttpCode(HttpStatus.ACCEPTED)
  requestOtp(@Body() body: EmailOtpDto, @Req() request: Request) {
    return this.auth.requestOtp(
      body.email,
      body.purpose,
      request.ip ?? request.socket.remoteAddress,
    );
  }

  @Post('resend')
  @HttpCode(HttpStatus.ACCEPTED)
  resendOtp(@Body() body: EmailOtpDto, @Req() request: Request) {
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
    const result = await this.auth.verifyOtp(body.email, body.purpose, body.code, {
      requestIp: request.ip ?? request.socket.remoteAddress,
      userAgent: request.get('user-agent'),
    });
    const production = process.env.NODE_ENV === 'production';

    response.cookie('wivah_session', result.sessionToken, {
      httpOnly: true,
      secure: production,
      sameSite: 'lax',
      path: '/',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    return { data: { authenticated: true }, meta: {} };
  }
}
