import { Body, Controller, Delete, Get, Header, Param, ParseUUIDPipe, Post, Query, Req, UseGuards } from '@nestjs/common';
import { AllowPasswordPilot } from '../auth/password-pilot.guard';
import { AuthenticatedRequest, SessionAuthGuard } from '../auth/session-auth.guard';
import { SaveShortlistDto, ShortlistPageDto, ShortlistStatusDto } from './shortlists.dto';
import { ShortlistsService } from './shortlists.service';

@Controller('shortlists')
@UseGuards(SessionAuthGuard)
@AllowPasswordPilot()
export class ShortlistsController {
  constructor(private readonly shortlists: ShortlistsService) {}

  @Post()
  @Header('Cache-Control', 'private, no-store')
  save(@Req() request: AuthenticatedRequest, @Body() body: SaveShortlistDto) {
    return this.shortlists.save(request.authenticatedUserId, body.profileId);
  }

  @Delete(':profileId')
  @Header('Cache-Control', 'private, no-store')
  remove(@Req() request: AuthenticatedRequest, @Param('profileId', new ParseUUIDPipe()) profileId: string) {
    return this.shortlists.remove(request.authenticatedUserId, profileId);
  }

  @Get('status')
  @Header('Cache-Control', 'private, no-store')
  status(@Req() request: AuthenticatedRequest, @Query() query: ShortlistStatusDto) {
    return this.shortlists.status(request.authenticatedUserId, query.profileIds);
  }

  @Get()
  @Header('Cache-Control', 'private, no-store')
  list(@Req() request: AuthenticatedRequest, @Query() query: ShortlistPageDto) {
    return this.shortlists.list(request.authenticatedUserId, query);
  }
}
