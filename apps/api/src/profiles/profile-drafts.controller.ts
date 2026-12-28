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
import { SessionMethod } from '@prisma/client';
import { AuthenticatedRequest, SessionAuthGuard } from '../auth/session-auth.guard';
import { AllowPasswordPilot } from '../auth/password-pilot.guard';
import { ProfileDraftsService } from './profile-drafts.service';
import { SubmitProfileDto, UpdateProfileDraftDto } from './profile-draft.dto';

@Controller('profiles')
@UseGuards(SessionAuthGuard)
export class ProfileDraftsController {
  constructor(private readonly drafts: ProfileDraftsService) {}

  @Get('me')
  @Header('Cache-Control', 'private, no-store')
  @AllowPasswordPilot()
  listMyProfiles(@Req() request: AuthenticatedRequest) {
    return this.drafts.listForUser(request.authenticatedUserId, request.sessionMethod === SessionMethod.PASSWORD_PILOT);
  }

  @Get(':profileId/review-status')
  @Header('Cache-Control', 'private, no-store')
  @AllowPasswordPilot()
  reviewStatus(@Req() request: AuthenticatedRequest, @Param('profileId', new ParseUUIDPipe()) profileId: string) {
    return this.drafts.getReviewStatus(request.authenticatedUserId, profileId);
  }

  @Get(':profileId/preview')
  @Header('Cache-Control', 'private, no-store')
  @AllowPasswordPilot()
  preview(@Req() request: AuthenticatedRequest, @Param('profileId', new ParseUUIDPipe()) profileId: string) {
    return this.drafts.getMemberPreview(request.authenticatedUserId, profileId);
  }

  @Post()
  createDraft(@Req() request: AuthenticatedRequest) {
    return this.drafts.createForUser(request.authenticatedUserId);
  }

  @Patch(':profileId/draft')
  @Header('Cache-Control', 'private, no-store')
  @AllowPasswordPilot()
  updateDraft(
    @Req() request: AuthenticatedRequest,
    @Param('profileId', new ParseUUIDPipe()) profileId: string,
    @Body() body: UpdateProfileDraftDto,
  ) {
    return this.drafts.updateDraft(request.authenticatedUserId, profileId, body, request.sessionMethod === SessionMethod.PASSWORD_PILOT);
  }

  @Post(':profileId/submit')
  @Header('Cache-Control', 'private, no-store')
  @AllowPasswordPilot()
  submitDraft(
    @Req() request: AuthenticatedRequest,
    @Param('profileId', new ParseUUIDPipe()) profileId: string,
    @Body() body: SubmitProfileDto,
  ) {
    return this.drafts.submitDraft(request.authenticatedUserId, profileId, body, request.sessionMethod === SessionMethod.PASSWORD_PILOT);
  }

  @Post(':profileId/corrections')
  @Header('Cache-Control', 'private, no-store')
  @AllowPasswordPilot()
  startCorrections(
    @Req() request: AuthenticatedRequest,
    @Param('profileId', new ParseUUIDPipe()) profileId: string,
  ) {
    return this.drafts.startCorrections(request.authenticatedUserId, profileId);
  }
}
