import { Controller, Get, Header, Param, ParseUUIDPipe, Query, Req, UseGuards } from '@nestjs/common';
import { AllowPasswordPilot } from '../auth/password-pilot.guard';
import { AuthenticatedRequest, SessionAuthGuard } from '../auth/session-auth.guard';
import { PublicProfileSearchDto } from './public-profile-search.dto';
import { PublicProfilesService } from './public-profiles.service';
import { RecommendationsService } from './recommendations.service';

@Controller('member/profiles')
@UseGuards(SessionAuthGuard)
@AllowPasswordPilot()
export class MemberDiscoveryController {
  constructor(private readonly profiles: PublicProfilesService, private readonly recommendations: RecommendationsService) {}

  @Get('search')
  @Header('Cache-Control', 'private, no-store')
  search(@Req() request: AuthenticatedRequest, @Query() query: PublicProfileSearchDto) {
    return this.profiles.searchForMember(query, request.authenticatedUserId);
  }

  @Get(':profileId/summary')
  @Header('Cache-Control', 'private, no-store')
  async summary(@Req() request: AuthenticatedRequest, @Param('profileId', new ParseUUIDPipe()) profileId: string) {
    const result = await this.profiles.getMemberSummary(profileId, request.authenticatedUserId);
    await this.recommendations.recordAuthorizedOpen(request.authenticatedUserId, profileId);
    return result;
  }
}
