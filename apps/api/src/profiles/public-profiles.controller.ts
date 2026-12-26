import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { PublicProfileSearchDto } from './public-profile-search.dto';
import { PublicProfilesService } from './public-profiles.service';

@Controller('profiles')
export class PublicProfilesController {
  constructor(private readonly profiles: PublicProfilesService) {}

  @Get('search')
  search(@Query() query: PublicProfileSearchDto) {
    return this.profiles.search(query);
  }

  @Get(':profileId/public')
  getPublicSummary(@Param('profileId', new ParseUUIDPipe()) profileId: string) {
    return this.profiles.getPublicSummary(profileId);
  }
}
