import { Controller, Get, Header, Query, Req, UseGuards } from '@nestjs/common';
import { AllowPasswordPilot } from '../auth/password-pilot.guard';
import { AuthenticatedRequest, SessionAuthGuard } from '../auth/session-auth.guard';
import { RecommendationsPageDto } from './recommendations.dto';
import { RecommendationsService } from './recommendations.service';

@Controller('member/recommendations')
@UseGuards(SessionAuthGuard)
@AllowPasswordPilot()
export class MemberRecommendationsController {
  constructor(private readonly recommendations: RecommendationsService) {}

  @Get()
  @Header('Cache-Control', 'private, no-store')
  list(@Req() request: AuthenticatedRequest, @Query() query: RecommendationsPageDto) {
    return this.recommendations.list(request.authenticatedUserId, query);
  }
}
