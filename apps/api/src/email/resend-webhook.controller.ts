import {
  BadRequestException,
  Controller,
  Headers,
  Post,
  RawBodyRequest,
  Req,
} from '@nestjs/common';
import { Request } from 'express';
import { ResendWebhookService } from './resend-webhook.service';

@Controller('webhooks/resend')
export class ResendWebhookController {
  constructor(private readonly webhooks: ResendWebhookService) {}

  @Post()
  receive(
    @Req() request: RawBodyRequest<Request>,
    @Headers('svix-id') id?: string,
    @Headers('svix-timestamp') timestamp?: string,
    @Headers('svix-signature') signature?: string,
  ) {
    if (!request.rawBody || !id || !timestamp || !signature) {
      throw new BadRequestException('Invalid webhook request');
    }

    return this.webhooks.receive(request.rawBody.toString('utf8'), {
      id,
      timestamp,
      signature,
    });
  }
}
