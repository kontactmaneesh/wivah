import { AdminPilotGuard } from '../admin/admin-pilot.guard';
import { PhotoStore } from '../photos/photo-store';
import { PhotosService } from '../photos/photos.service';
import { PhotoJobsService } from '../photos/photo-jobs.service';
import { OwnerPhotosController, AdminPhotosController, GuestPhotosController } from '../photos/photos.controller';
import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { ProfileDraftsController } from './profile-drafts.controller';
import { ProfileDraftsService } from './profile-drafts.service';
import { PublicProfilesController } from './public-profiles.controller';
import { PublicProfilesService } from './public-profiles.service';
import { MemberDiscoveryController } from './member-discovery.controller';
import { PartnerPreferencesController } from './partner-preferences.controller';
import { PartnerPreferencesService } from './partner-preferences.service';
import { MemberRecommendationsController } from './recommendations.controller';
import { RecommendationsService } from './recommendations.service';
import { RecommendationRefreshWorker } from './recommendation-refresh.worker';

@Module({
  imports: [AuthModule, NotificationsModule],
  controllers: [OwnerPhotosController, AdminPhotosController, GuestPhotosController, PublicProfilesController, ProfileDraftsController, MemberDiscoveryController, PartnerPreferencesController, MemberRecommendationsController],
  providers: [AdminPilotGuard, PhotoStore, PhotosService, PhotoJobsService, PublicProfilesService, ProfileDraftsService, PartnerPreferencesService, RecommendationsService, RecommendationRefreshWorker],
  exports: [PublicProfilesService],
})
export class ProfilesModule {}
