import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';

const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '::1']);

@Injectable()
export class LocalMockProfileGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    if (
      this.config.get<string>('NODE_ENV') !== 'development' ||
      this.config.get<string>('LOCAL_MOCK_MEMBER_ENABLED') !== 'true'
    ) {
      throw new NotFoundException();
    }

    const request = context.switchToHttp().getRequest<Request>();
    const origin = request.get('origin');
    const allowedOrigin = this.config.get<string>('WEB_ORIGIN') ?? 'http://127.0.0.1:5173';
    const remoteAddress = (request.socket.remoteAddress ?? '').replace(/^::ffff:/, '');
    const hostHeader = request.get('host') ?? '';
    const hostName = hostHeader.startsWith('[')
      ? hostHeader.slice(1, hostHeader.indexOf(']'))
      : hostHeader.split(':')[0];

    if (
      !origin || origin !== new URL(allowedOrigin).origin ||
      !LOOPBACK_HOSTS.has(remoteAddress) || !LOOPBACK_HOSTS.has(hostName)
    ) {
      throw new ForbiddenException('Local mock profile access is restricted to this machine and the configured web origin');
    }

    return true;
  }
}
