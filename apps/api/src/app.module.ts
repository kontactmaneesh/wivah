import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AuthModule } from './auth/auth.module';
import { DatabaseModule } from './database/database.module';
import { EmailModule } from './email/email.module';
import { HealthModule } from './health/health.module';
import { ProfilesModule } from './profiles/profiles.module';
import { LocalMockProfileModule } from './local-mock-profile/local-mock-profile.module';
import { ShortlistsModule } from './shortlists/shortlists.module';
import { AdminModule } from './admin/admin.module';
import { InterestsModule } from './interests/interests.module';
import { NotificationsModule } from './notifications/notifications.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['apps/api/.env', '.env'],
    }),
    DatabaseModule,
    EmailModule,
    AuthModule,
    ProfilesModule,
    LocalMockProfileModule,
    ShortlistsModule,
    AdminModule,
    InterestsModule,
    NotificationsModule,
    HealthModule,
  ],
})
export class AppModule {}
