import { CanActivate, ExecutionContext, Injectable, NotFoundException, SetMetadata } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';
import { normalizeIp } from './session-data';

export const ALLOW_PASSWORD_PILOT = 'allowPasswordPilot';
export const AllowPasswordPilot = () => SetMetadata(ALLOW_PASSWORD_PILOT, true);

const loopback = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);

@Injectable()
export class PasswordPilotGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}

  canActivate(context: ExecutionContext) {
    if (!this.allows(context.switchToHttp().getRequest<Request>())) {
      throw new NotFoundException();
    }
    return true;
  }

  allows(request: Request) {
    if (
      this.config.get('NODE_ENV') !== 'development' ||
      this.config.get('LOCAL_PASSWORD_AUTH_ENABLED') !== 'true' ||
      !loopback.has(normalizeIp(request.socket.remoteAddress) ?? '') ||
      !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(request.get('host') ?? '')
    ) return false;

    try {
      const web = new URL(this.config.get('WEB_ORIGIN') ?? 'http://127.0.0.1:5173');
      const database = new URL(this.config.getOrThrow('DATABASE_URL'));
      const referer = request.get('referer');
      const origin = request.get('origin') ?? (referer ? new URL(referer).origin : '');
      return loopback.has(web.hostname) && loopback.has(database.hostname) && origin === web.origin;
    } catch {
      return false;
    }
  }
}
