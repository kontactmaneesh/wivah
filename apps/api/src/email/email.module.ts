import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { EmailDeliveryService } from './email-delivery.service';
import { EMAIL_PROVIDER } from './email.types';
import { OutboxPayloadCipher } from './outbox-payload-cipher.service';
import { ResendEmailProvider } from './resend-email.provider';
import { ResendWebhookController } from './resend-webhook.controller';
import { ResendWebhookService } from './resend-webhook.service';

@Module({
  imports: [DatabaseModule],
  controllers: [ResendWebhookController],
  providers: [
    ResendEmailProvider,
    { provide: EMAIL_PROVIDER, useExisting: ResendEmailProvider },
    OutboxPayloadCipher,
    EmailDeliveryService,
    ResendWebhookService,
  ],
  exports: [EmailDeliveryService, OutboxPayloadCipher],
})
export class EmailModule {}
