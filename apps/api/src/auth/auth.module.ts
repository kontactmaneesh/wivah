import { Module } from '@nestjs/common';
import { EmailModule } from '../email/email.module';
import { AuthController } from './auth.controller';
import { SessionController } from './session.controller';
import { AuthService } from './auth.service';
import { OtpCryptoService } from './otp-crypto.service';
import { SessionAuthGuard } from './session-auth.guard';

@Module({
  imports: [EmailModule],
  controllers: [AuthController, SessionController],
  providers: [AuthService, OtpCryptoService, SessionAuthGuard],
  exports: [SessionAuthGuard],
})
export class AuthModule {}
