import { Controller, Post, Body, Headers, UnauthorizedException, HttpCode, HttpStatus } from '@nestjs/common';
import { WebhooksService } from './webhooks.service';
import type { WebhookPayload } from '../payments/interfaces/webhook.interface';

@Controller('webhooks')
export class WebhooksController {
  constructor(private readonly webhooksService: WebhooksService) {}

  @Post('authorizenet')
  @HttpCode(HttpStatus.OK)
  async handleAuthorizeNetWebhook(
    @Body() payload: WebhookPayload, 
    @Headers() headers: Record<string, string>
  ) {
    const signature = headers['x-anet-signature'] || headers['X-ANET-SIGNATURE'];
    
    if (!signature) {
      throw new UnauthorizedException('Missing webhook signature');
    }

    if (!this.webhooksService.verifySignature(payload, signature)) {
      throw new UnauthorizedException('Invalid webhook signature');
    }

    try {
      await this.webhooksService.processWebhook(payload);
      return { 
        status: 'received',
        notificationId: payload.notificationId,
        eventType: payload.eventType 
      };
    } catch (error) {
      console.error('Error processing webhook:', error);
      throw error;
    }
  }
}