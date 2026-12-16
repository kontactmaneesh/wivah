import { Controller, Get, Req, Res, UseGuards } from '@nestjs/common';
import type { Request, Response } from 'express';
import { randomBytes } from 'node:crypto';
import { readCookie, SessionAuthGuard } from './session-auth.guard';

@Controller('auth')
export class SessionController {
  @Get('csrf')
  @UseGuards(SessionAuthGuard)
  csrfToken(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    const token = readCookie(request.headers.cookie, 'wivah_csrf')
      ?? randomBytes(32).toString('base64url');
    const production = process.env.NODE_ENV === 'production';
    response.cookie('wivah_csrf', token, {
      httpOnly: false,
      secure: production,
      sameSite: 'lax',
      path: '/',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    return { data: { csrfToken: token }, meta: {} };
  }
}
