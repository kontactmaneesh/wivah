import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { AdminController } from './admin.controller';
import { AdminPilotGuard } from './admin-pilot.guard';
import { AdminService } from './admin.service';

@Module({ imports: [AuthModule, NotificationsModule], controllers: [AdminController], providers: [AdminService, AdminPilotGuard] })
export class AdminModule {}
