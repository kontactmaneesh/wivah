import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthenticatedRequest, SessionAuthGuard } from '../auth/session-auth.guard';
import { ProfileDraftsService } from './profile-drafts.service';
import { UpdateProfileDraftDto } from './profile-draft.dto';

@Controller('profiles')
@UseGuards(SessionAuthGuard)
export class ProfileDraftsController {
  constructor(private readonly drafts: ProfileDraftsService) {}

  @Get('me')
  @Header('Cache-Control', 'private, no-store')
  listMyProfiles(@Req() request: AuthenticatedRequest) {
    return this.drafts.listForUser(request.authenticatedUserId);
  }

  @Post()
  createDraft(@Req() request: AuthenticatedRequest) {
    return this.drafts.createForUser(request.authenticatedUserId);
  }

  @Patch(':profileId/draft')
  updateDraft(
    @Req() request: AuthenticatedRequest,
    @Param('profileId', new ParseUUIDPipe()) profileId: string,
    @Body() body: UpdateProfileDraftDto,
  ) {
    return this.drafts.updateDraft(request.authenticatedUserId, profileId, body);
  }
}
