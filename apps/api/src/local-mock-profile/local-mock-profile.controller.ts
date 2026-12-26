import { Body, Controller, Get, Put, UseGuards } from '@nestjs/common';
import { LocalMockProfileGuard } from './local-mock-profile.guard';
import { SaveLocalMockProfileDto } from './local-mock-profile.dto';
import { LocalMockProfileService } from './local-mock-profile.service';

@Controller('dev/mock-member/profile')
@UseGuards(LocalMockProfileGuard)
export class LocalMockProfileController {
  constructor(private readonly profiles: LocalMockProfileService) {}

  @Get()
  getDraft() {
    return this.profiles.getDraft();
  }

  @Put()
  saveDraft(@Body() body: SaveLocalMockProfileDto) {
    return this.profiles.saveDraft(body);
  }
}
