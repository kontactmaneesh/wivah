import { BadRequestException, Controller, Get, Header, HttpCode, Param, ParseUUIDPipe, Post, Query, Req, UseGuards } from '@nestjs/common';
import { AuthenticatedRequest, MemberOnly, SessionAuthGuard } from '../auth/session-auth.guard';
import { AllowPasswordPilot } from '../auth/password-pilot.guard';
import { NotificationsService } from './notifications.service';

@Controller('notifications')
@UseGuards(SessionAuthGuard)
@AllowPasswordPilot()
@MemberOnly()
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  @Header('Cache-Control', 'private, no-store')
  list(@Req() request: AuthenticatedRequest, @Query('filter') filter?: string, @Query('limit') limit?: string, @Query('cursor') cursor?: string) {
    if (filter !== undefined && filter !== 'all' && filter !== 'unread') throw new BadRequestException('Invalid filter');
    if (limit !== undefined && (typeof limit !== 'string' || !/^[1-9][0-9]?$/.test(limit))) throw new BadRequestException('Invalid limit');
    return this.notifications.list(request.authenticatedUserId, filter ?? 'all', Number(limit ?? 20), cursor);
  }

  @Get(':notificationId/target')
  @Header('Cache-Control', 'private, no-store')
  target(@Req() request: AuthenticatedRequest, @Param('notificationId', ParseUUIDPipe) id: string) {
    return this.notifications.target(request.authenticatedUserId, id);
  }

  @Post(':notificationId/read')
  @HttpCode(200)
  @Header('Cache-Control', 'private, no-store')
  read(@Req() request: AuthenticatedRequest, @Param('notificationId', ParseUUIDPipe) id: string) {
    return this.notifications.markRead(request.authenticatedUserId, id);
  }

  @Post('read-all')
  @HttpCode(200)
  @Header('Cache-Control', 'private, no-store')
  readAll(@Req() request: AuthenticatedRequest) {
    return this.notifications.markAllRead(request.authenticatedUserId);
  }
}
