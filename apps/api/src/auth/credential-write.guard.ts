import { CanActivate, Injectable, ServiceUnavailableException } from '@nestjs/common';

// A rollback must retain the expanded Prisma reader and all session checks.
// Pause proof issuance and credential changes while login and logout stay live.
@Injectable()
export class CredentialWriteGuard implements CanActivate {
  canActivate(): boolean {
    if (process.env.AUTH_ROLLBACK_MODE === 'true') {
      throw new ServiceUnavailableException('Account changes are temporarily paused.');
    }
    return true;
  }
}
