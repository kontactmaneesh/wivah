import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ProfileDraftsController } from './profile-drafts.controller';
import { ProfileDraftsService } from './profile-drafts.service';
import { PublicProfilesController } from './public-profiles.controller';
import { PublicProfilesService } from './public-profiles.service';

@Module({
  imports: [AuthModule],
  controllers: [PublicProfilesController, ProfileDraftsController],
  providers: [PublicProfilesService, ProfileDraftsService],
  exports: [PublicProfilesService],
})
export class ProfilesModule {}
