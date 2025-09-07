import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac } from 'crypto';
import { WebhookPayload } from '../payments/interfaces/webhook.interface';
import { WEBHOOK_EVENTS } from '../common/config/authorizenet.config';
import { LoggerService } from '../common/services/logger.service';
import { MetricsService } from '../common/services/metrics.service';

@Injectable()
export class WebhooksService {
  private webhookSecret: string;

  constructor(
    private configService: ConfigService,
    private logger: LoggerService,
    private metrics: MetricsService,
  ) {
    this.webhookSecret = this.configService.get<string>('WEBHOOK_SECRET') || '';
  }

  verifySignature(payload: any, signature: string): boolean {
    if (!this.webhookSecret) {
      console.warn('Webhook secret not configured');
      return false;
    }

    if (!signature) {
      return false;
    }

    const expectedSignature = createHmac('sha512', this.webhookSecret)
      .update(JSON.stringify(payload))
      .digest('hex')
      .toUpperCase();

    const receivedSignature = signature.replace('sha512=', '').toUpperCase();
    
    return expectedSignature === receivedSignature;
  }

  async processWebhook(payload: WebhookPayload): Promise<void> {
    const startTime = Date.now();
    const eventType = payload.eventType;
    
    this.logger.logWebhookEvent('received', {
      eventType,
      notificationId: payload.notificationId,
      webhookId: payload.webhookId,
      transactionId: payload.payload?.id,
    });
    
    try {
      switch (eventType) {
        case WEBHOOK_EVENTS.NET_PAYMENT_SUCCESS:
          await this.handlePaymentSuccess(payload);
          break;
        case WEBHOOK_EVENTS.NET_PAYMENT_FAILED:
          await this.handlePaymentFailure(payload);
          break;
        case WEBHOOK_EVENTS.NET_REFUND_SUCCESS:
          await this.handleRefundSuccess(payload);
          break;
        case WEBHOOK_EVENTS.NET_REFUND_FAILED:
          await this.handleRefundFailure(payload);
          break;
        case WEBHOOK_EVENTS.NET_SUBSCRIPTION_CREATED:
          await this.handleSubscriptionCreated(payload);
          break;
        case WEBHOOK_EVENTS.NET_SUBSCRIPTION_CANCELLED:
          await this.handleSubscriptionCancelled(payload);
          break;
        default:
          this.logger.warn({
            event: 'webhook_unknown_event',
            message: `Unhandled webhook event type: ${eventType}`,
            eventType,
            notificationId: payload.notificationId,
          });
      }

      const duration = Date.now() - startTime;
      
      this.logger.logWebhookEvent('processed', {
        eventType,
        notificationId: payload.notificationId,
        duration,
        status: 'success',
      });
      
      this.metrics.recordWebhookRequest(eventType, 'success', duration);
      
    } catch (error) {
      const duration = Date.now() - startTime;
      
      this.logger.logWebhookEvent('error', {
        eventType,
        notificationId: payload.notificationId,
        error: error.message,
        stack: error.stack,
        duration,
      });
      
      this.metrics.recordWebhookError(eventType, error.constructor.name);
      this.metrics.recordWebhookRequest(eventType, 'error', duration);
      
      throw error;
    }
  }

  private async handlePaymentSuccess(payload: WebhookPayload): Promise<void> {
    console.log('Payment successful:', {
      transactionId: payload.payload.id,
      authCode: payload.payload.authCode,
      amount: payload.payload.authAmount,
      responseCode: payload.payload.responseCode
    });
    
    // TODO: Implement business logic
    // - Update order status in database
    // - Send confirmation email to customer
    // - Trigger fulfillment process
    // - Update inventory if applicable
  }

  private async handlePaymentFailure(payload: WebhookPayload): Promise<void> {
    console.log('Payment failed:', {
      transactionId: payload.payload.id,
      responseCode: payload.payload.responseCode,
      amount: payload.payload.authAmount
    });
    
    // TODO: Implement business logic
    // - Update order status to failed
    // - Send failure notification to customer
    // - Log failure for retry or manual review
    // - Release reserved inventory
  }

  private async handleRefundSuccess(payload: WebhookPayload): Promise<void> {
    console.log('Refund successful:', {
      transactionId: payload.payload.id,
      amount: payload.payload.authAmount,
      responseCode: payload.payload.responseCode
    });
    
    // TODO: Implement business logic
    // - Update refund status in database
    // - Send refund confirmation to customer
    // - Update accounting records
    // - Adjust customer loyalty points if applicable
  }

  private async handleRefundFailure(payload: WebhookPayload): Promise<void> {
    console.log('Refund failed:', {
      transactionId: payload.payload.id,
      responseCode: payload.payload.responseCode,
      amount: payload.payload.authAmount
    });
    
    // TODO: Implement business logic
    // - Mark refund as failed in database
    // - Alert customer service team
    // - Queue for manual review and retry
  }

  private async handleSubscriptionCreated(payload: WebhookPayload): Promise<void> {
    console.log('Subscription created:', {
      subscriptionId: payload.payload.id,
      responseCode: payload.payload.responseCode
    });
    
    // TODO: Implement business logic
    // - Activate customer subscription
    // - Send welcome email with subscription details
    // - Set up recurring billing notifications
    // - Grant access to subscription-based features
  }

  private async handleSubscriptionCancelled(payload: WebhookPayload): Promise<void> {
    console.log('Subscription cancelled:', {
      subscriptionId: payload.payload.id,
      responseCode: payload.payload.responseCode
    });
    
    // TODO: Implement business logic
    // - Deactivate customer subscription
    // - Send cancellation confirmation
    // - Schedule end-of-period access revocation
    // - Process any final billing or refunds
  }
}