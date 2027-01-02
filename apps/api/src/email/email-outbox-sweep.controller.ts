import {
  Controller,
  ForbiddenException,
  Get,
  Header,
  Headers,
  Post,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { timingSafeEqual } from 'node:crypto';
import { EmailDeliveryService } from './email-delivery.service';

@Controller('internal/email-outbox')
export class EmailOutboxSweepController {
  constructor(
    private readonly config: ConfigService,
    private readonly delivery: EmailDeliveryService,
  ) {}

  @Post('sweep')
  async sweep(@Headers('authorization') authorization?: string) {
    this.authorize(authorization);
    return this.delivery.sweepDue();
  }

  @Get('status')
  @Header('Cache-Control', 'no-store')
  async status(@Headers('authorization') authorization?: string) {
    this.authorize(authorization);
    return this.delivery.statusSnapshot();
  }

  private authorize(authorization?: string) {
    const secret = this.config.get<string>('EMAIL_OUTBOX_SWEEP_SECRET');
    if (!secret || Buffer.byteLength(secret) < 32) {
      throw new ServiceUnavailableException('Email outbox sweep is not configured');
    }
    const supplied = authorization?.startsWith('Bearer ')
      ? authorization.slice('Bearer '.length)
      : '';
    const expectedBytes = Buffer.from(secret);
    const suppliedBytes = Buffer.from(supplied);
    if (
      !supplied ||
      expectedBytes.length !== suppliedBytes.length ||
      !timingSafeEqual(expectedBytes, suppliedBytes)
    ) {
      throw new ForbiddenException();
    }
  }
}
