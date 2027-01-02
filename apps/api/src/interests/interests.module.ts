import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ProfilesModule } from '../profiles/profiles.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { InterestsController } from './interests.controller';
import { InterestsService } from './interests.service';

@Module({
  imports: [AuthModule, ProfilesModule, NotificationsModule],
  controllers: [InterestsController],
  providers: [InterestsService],
})
export class InterestsModule {}
