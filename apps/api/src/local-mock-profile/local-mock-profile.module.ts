import { Module } from '@nestjs/common';
import { LocalMockProfileController } from './local-mock-profile.controller';
import { LocalMockProfileGuard } from './local-mock-profile.guard';
import { LocalMockProfileService } from './local-mock-profile.service';

@Module({
  controllers: [LocalMockProfileController],
  providers: [LocalMockProfileGuard, LocalMockProfileService],
})
export class LocalMockProfileModule {}
