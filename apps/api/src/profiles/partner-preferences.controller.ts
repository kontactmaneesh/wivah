import { Body, Controller, Get, Header, Param, ParseUUIDPipe, Put, Req, UseGuards } from '@nestjs/common';
import { AuthenticatedRequest, SessionAuthGuard } from '../auth/session-auth.guard';
import { AllowPasswordPilot } from '../auth/password-pilot.guard';
import { PartnerPreferencesService } from './partner-preferences.service';
import { ConfirmLookingForDto, UpdatePartnerPreferencesDto } from './partner-preferences.dto';

@Controller('profiles/:profileId/partner-preferences')
@UseGuards(SessionAuthGuard)
@AllowPasswordPilot()
export class PartnerPreferencesController {
  constructor(private readonly preferences: PartnerPreferencesService) {}

  @Get()
  @Header('Cache-Control', 'private, no-store')
  get(@Req() request: AuthenticatedRequest, @Param('profileId', new ParseUUIDPipe()) profileId: string) {
    return this.preferences.get(request.authenticatedUserId, profileId);
  }

  @Put('looking-for')
  @Header('Cache-Control', 'private, no-store')
  confirmLookingFor(@Req() request: AuthenticatedRequest, @Param('profileId', new ParseUUIDPipe()) profileId: string, @Body() body: ConfirmLookingForDto) {
    return this.preferences.confirmLookingFor(request.authenticatedUserId, profileId, body);
  }

  @Put()
  @Header('Cache-Control', 'private, no-store')
  update(
    @Req() request: AuthenticatedRequest,
    @Param('profileId', new ParseUUIDPipe()) profileId: string,
    @Body() body: UpdatePartnerPreferencesDto,
  ) {
    return this.preferences.update(request.authenticatedUserId, profileId, body);
  }
}
