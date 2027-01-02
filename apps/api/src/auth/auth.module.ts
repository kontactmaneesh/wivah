import { Module } from '@nestjs/common';
import { EmailModule } from '../email/email.module';
import { AuthController } from './auth.controller';
import { SessionController } from './session.controller';
import { AuthService } from './auth.service';
import { OtpCryptoService } from './otp-crypto.service';
import { SessionAuthGuard } from './session-auth.guard';
import { PasswordAuthController } from './password-auth.controller';
import { PasswordAuthService } from './password-auth.service';
import { PasswordPilotGuard } from './password-pilot.guard';
import { PasswordRateLimitService } from './password-rate-limit.service';
import { MemberAuthenticationController } from './member-authentication.controller';

@Module({
  imports: [EmailModule],
  controllers: [AuthController, SessionController, PasswordAuthController, MemberAuthenticationController],
  providers: [AuthService, OtpCryptoService, SessionAuthGuard, PasswordAuthService, PasswordPilotGuard, PasswordRateLimitService],
  exports: [SessionAuthGuard, PasswordPilotGuard, PasswordRateLimitService],
})
export class AuthModule {}
