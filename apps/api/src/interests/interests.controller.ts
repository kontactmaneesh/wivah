import { Body, Controller, Get, Header, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post, Query, Req, UseGuards } from '@nestjs/common';
import { AllowPasswordPilot } from '../auth/password-pilot.guard';
import { AuthenticatedRequest, SessionAuthGuard } from '../auth/session-auth.guard';
import { ContactConsentDto, CreateInterestDto, InterestPageDto } from './interests.dto';
import { InterestsService } from './interests.service';

@Controller('interests')
@UseGuards(SessionAuthGuard)
@AllowPasswordPilot()
export class InterestsController {
  constructor(private readonly interests: InterestsService) {}

  @Get('preview/:profileId')
  @Header('Cache-Control', 'private, no-store')
  preview(@Req() req: AuthenticatedRequest, @Param('profileId', ParseUUIDPipe) profileId: string) {
    return this.interests.preview(req.authenticatedUserId, profileId);
  }

  @Get(':id/contact-preview')
  @Header('Cache-Control', 'private, no-store')
  contactPreview(@Req() req: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.interests.contactPreview(req.authenticatedUserId, id);
  }

  @Get(':id/notification-entry')
  @Header('Cache-Control', 'private, no-store')
  notificationEntry(@Req() req: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.interests.notificationEntry(req.authenticatedUserId, id);
  }

  @Get(':id/contact-details')
  @Header('Cache-Control', 'private, no-store')
  contactDetails(@Req() req: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.interests.contactDetails(req.authenticatedUserId, id);
  }

  @Post(':id/contact-consent')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'private, no-store')
  contactConsent(@Req() req: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string, @Body() body: ContactConsentDto) {
    return this.interests.grantLegacyConsent(req.authenticatedUserId, id, body.consentProof);
  }

  @Post()
  @Header('Cache-Control', 'private, no-store')
  send(@Req() req: AuthenticatedRequest, @Body() body: CreateInterestDto) {
    return this.interests.send(req.authenticatedUserId, body.recipientProfileId, body.consentProof);
  }

  @Get('sent')
  @Header('Cache-Control', 'private, no-store')
  sent(@Req() req: AuthenticatedRequest, @Query() query: InterestPageDto) {
    return this.interests.list(req.authenticatedUserId, 'sent', query.page);
  }

  @Get('received')
  @Header('Cache-Control', 'private, no-store')
  received(@Req() req: AuthenticatedRequest, @Query() query: InterestPageDto) {
    return this.interests.list(req.authenticatedUserId, 'received', query.page);
  }

  @Post(':id/accept')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'private, no-store')
  accept(@Req() req: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string, @Body() body: ContactConsentDto) {
    return this.interests.respond(req.authenticatedUserId, id, 'ACCEPTED', body.consentProof);
  }

  @Post(':id/reject')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'private, no-store')
  reject(@Req() req: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.interests.respond(req.authenticatedUserId, id, 'REJECTED');
  }

  @Post(':id/withdraw')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'private, no-store')
  withdraw(@Req() req: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.interests.respond(req.authenticatedUserId, id, 'WITHDRAWN');
  }
}
