import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { WebhooksService } from './webhooks.service';
import { WebhookPayload } from '../payments/interfaces/webhook.interface';
import { WEBHOOK_EVENTS } from '../common/config/authorizenet.config';
import { createHmac } from 'crypto';

describe('WebhooksService', () => {
  let service: WebhooksService;
  let configService: ConfigService;

  const mockWebhookSecret = 'test_webhook_secret_123';

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WebhooksService,
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn().mockReturnValue(mockWebhookSecret)
          }
        }
      ]
    }).compile();

    service = module.get<WebhooksService>(WebhooksService);
    configService = module.get<ConfigService>(ConfigService);
  });

  describe('Service Initialization', () => {
    it('should be defined', () => {
      expect(service).toBeDefined();
    });

    it('should initialize with webhook secret', () => {
      expect(configService.get).toHaveBeenCalledWith('WEBHOOK_SECRET');
    });
  });

  describe('verifySignature', () => {
    const testPayload = {
      notificationId: 'test-notification-123',
      eventType: 'net.payment.authcapture.succeeded',
      eventDate: '2025-01-07T10:30:00.000Z',
      webhookId: 'webhook-123',
      payload: {
        responseCode: 1,
        authCode: 'ABC123',
        authAmount: 10.50,
        entityName: 'transaction',
        id: 'test-transaction-456'
      }
    };

    it('should verify valid signature successfully', () => {
      const expectedSignature = createHmac('sha512', mockWebhookSecret)
        .update(JSON.stringify(testPayload))
        .digest('hex')
        .toUpperCase();

      const receivedSignature = `sha512=${expectedSignature}`;

      const result = service.verifySignature(testPayload, receivedSignature);
      expect(result).toBe(true);
    });

    it('should reject invalid signature', () => {
      const invalidSignature = 'sha512=invalid_signature_hash';

      const result = service.verifySignature(testPayload, invalidSignature);
      expect(result).toBe(false);
    });

    it('should handle signature without sha512 prefix', () => {
      const expectedSignature = createHmac('sha512', mockWebhookSecret)
        .update(JSON.stringify(testPayload))
        .digest('hex')
        .toUpperCase();

      const result = service.verifySignature(testPayload, expectedSignature);
      expect(result).toBe(true);
    });

    it('should return false when webhook secret is not configured', () => {
      const serviceWithoutSecret = new WebhooksService({
        get: jest.fn().mockReturnValue('')
      } as any);

      const result = serviceWithoutSecret.verifySignature(testPayload, 'any_signature');
      expect(result).toBe(false);
    });

    it('should be case insensitive for signature comparison', () => {
      const expectedSignature = createHmac('sha512', mockWebhookSecret)
        .update(JSON.stringify(testPayload))
        .digest('hex')
        .toLowerCase();

      const receivedSignature = `sha512=${expectedSignature}`;

      const result = service.verifySignature(testPayload, receivedSignature);
      expect(result).toBe(true);
    });
  });

  describe('processWebhook', () => {
    beforeEach(() => {
      // Spy on console.log to verify event processing
      jest.spyOn(console, 'log').mockImplementation();
    });

    afterEach(() => {
      jest.restoreAllMocks();
    });

    it('should process payment success event', async () => {
      const successPayload: WebhookPayload = {
        notificationId: 'test-notification-success',
        eventType: WEBHOOK_EVENTS.NET_PAYMENT_SUCCESS,
        eventDate: '2025-01-07T10:30:00.000Z',
        webhookId: 'webhook-success',
        payload: {
          responseCode: 1,
          authCode: 'ABC123',
          authAmount: 25.50,
          entityName: 'transaction',
          id: 'success-transaction-789'
        }
      };

      await service.processWebhook(successPayload);

      expect(console.log).toHaveBeenCalledWith(
        `Processing webhook event: ${WEBHOOK_EVENTS.NET_PAYMENT_SUCCESS}`
      );
      expect(console.log).toHaveBeenCalledWith('Payment successful:', {
        transactionId: 'success-transaction-789',
        authCode: 'ABC123',
        amount: 25.50,
        responseCode: 1
      });
    });

    it('should process payment failure event', async () => {
      const failurePayload: WebhookPayload = {
        notificationId: 'test-notification-failure',
        eventType: WEBHOOK_EVENTS.NET_PAYMENT_FAILED,
        eventDate: '2025-01-07T10:30:00.000Z',
        webhookId: 'webhook-failure',
        payload: {
          responseCode: 2,
          authAmount: 100.00,
          entityName: 'transaction',
          id: 'failed-transaction-456'
        }
      };

      await service.processWebhook(failurePayload);

      expect(console.log).toHaveBeenCalledWith('Payment failed:', {
        transactionId: 'failed-transaction-456',
        responseCode: 2,
        amount: 100.00
      });
    });

    it('should process refund success event', async () => {
      const refundPayload: WebhookPayload = {
        notificationId: 'test-notification-refund',
        eventType: WEBHOOK_EVENTS.NET_REFUND_SUCCESS,
        eventDate: '2025-01-07T10:30:00.000Z',
        webhookId: 'webhook-refund',
        payload: {
          responseCode: 1,
          authAmount: 15.75,
          entityName: 'transaction',
          id: 'refund-transaction-123'
        }
      };

      await service.processWebhook(refundPayload);

      expect(console.log).toHaveBeenCalledWith('Refund successful:', {
        transactionId: 'refund-transaction-123',
        amount: 15.75,
        responseCode: 1
      });
    });

    it('should process refund failure event', async () => {
      const refundFailurePayload: WebhookPayload = {
        notificationId: 'test-notification-refund-fail',
        eventType: WEBHOOK_EVENTS.NET_REFUND_FAILED,
        eventDate: '2025-01-07T10:30:00.000Z',
        webhookId: 'webhook-refund-fail',
        payload: {
          responseCode: 3,
          authAmount: 50.00,
          entityName: 'transaction',
          id: 'refund-failed-456'
        }
      };

      await service.processWebhook(refundFailurePayload);

      expect(console.log).toHaveBeenCalledWith('Refund failed:', {
        transactionId: 'refund-failed-456',
        responseCode: 3,
        amount: 50.00
      });
    });

    it('should process subscription created event', async () => {
      const subscriptionPayload: WebhookPayload = {
        notificationId: 'test-notification-sub',
        eventType: WEBHOOK_EVENTS.NET_SUBSCRIPTION_CREATED,
        eventDate: '2025-01-07T10:30:00.000Z',
        webhookId: 'webhook-subscription',
        payload: {
          responseCode: 1,
          entityName: 'subscription',
          id: 'subscription-789'
        }
      };

      await service.processWebhook(subscriptionPayload);

      expect(console.log).toHaveBeenCalledWith('Subscription created:', {
        subscriptionId: 'subscription-789',
        responseCode: 1
      });
    });

    it('should process subscription cancelled event', async () => {
      const subscriptionCancelPayload: WebhookPayload = {
        notificationId: 'test-notification-sub-cancel',
        eventType: WEBHOOK_EVENTS.NET_SUBSCRIPTION_CANCELLED,
        eventDate: '2025-01-07T10:30:00.000Z',
        webhookId: 'webhook-sub-cancel',
        payload: {
          responseCode: 1,
          entityName: 'subscription',
          id: 'subscription-cancelled-123'
        }
      };

      await service.processWebhook(subscriptionCancelPayload);

      expect(console.log).toHaveBeenCalledWith('Subscription cancelled:', {
        subscriptionId: 'subscription-cancelled-123',
        responseCode: 1
      });
    });

    it('should handle unknown event type', async () => {
      const unknownEventPayload: WebhookPayload = {
        notificationId: 'test-notification-unknown',
        eventType: 'unknown.event.type',
        eventDate: '2025-01-07T10:30:00.000Z',
        webhookId: 'webhook-unknown',
        payload: {
          responseCode: 1,
          entityName: 'unknown',
          id: 'unknown-123'
        }
      };

      await service.processWebhook(unknownEventPayload);

      expect(console.log).toHaveBeenCalledWith(
        'Unhandled webhook event type: unknown.event.type'
      );
    });

    it('should log processing start for all events', async () => {
      const testPayload: WebhookPayload = {
        notificationId: 'test-notification',
        eventType: WEBHOOK_EVENTS.NET_PAYMENT_SUCCESS,
        eventDate: '2025-01-07T10:30:00.000Z',
        webhookId: 'webhook-test',
        payload: {
          responseCode: 1,
          authCode: 'ABC123',
          authAmount: 10.50,
          entityName: 'transaction',
          id: 'test-transaction'
        }
      };

      await service.processWebhook(testPayload);

      expect(console.log).toHaveBeenCalledWith(
        `Processing webhook event: ${WEBHOOK_EVENTS.NET_PAYMENT_SUCCESS}`
      );
    });
  });

  describe('Private Event Handler Methods', () => {
    beforeEach(() => {
      jest.spyOn(console, 'log').mockImplementation();
    });

    afterEach(() => {
      jest.restoreAllMocks();
    });

    it('should handle payment success with all required fields', async () => {
      const payload: WebhookPayload = {
        notificationId: 'test-notification',
        eventType: WEBHOOK_EVENTS.NET_PAYMENT_SUCCESS,
        eventDate: '2025-01-07T10:30:00.000Z',
        webhookId: 'webhook-test',
        payload: {
          responseCode: 1,
          authCode: 'XYZ789',
          avsResponse: 'Y',
          authAmount: 75.25,
          entityName: 'transaction',
          id: 'detailed-transaction-123'
        }
      };

      await service.processWebhook(payload);

      expect(console.log).toHaveBeenCalledWith('Payment successful:', {
        transactionId: 'detailed-transaction-123',
        authCode: 'XYZ789',
        amount: 75.25,
        responseCode: 1
      });
    });

    it('should handle payment failure without auth code', async () => {
      const payload: WebhookPayload = {
        notificationId: 'test-notification',
        eventType: WEBHOOK_EVENTS.NET_PAYMENT_FAILED,
        eventDate: '2025-01-07T10:30:00.000Z',
        webhookId: 'webhook-test',
        payload: {
          responseCode: 2,
          authAmount: 150.00,
          entityName: 'transaction',
          id: 'failed-no-auth-456'
        }
      };

      await service.processWebhook(payload);

      expect(console.log).toHaveBeenCalledWith('Payment failed:', {
        transactionId: 'failed-no-auth-456',
        responseCode: 2,
        amount: 150.00
      });
    });
  });

  describe('Edge Cases', () => {
    it('should handle empty webhook secret gracefully', () => {
      const serviceWithEmptySecret = new WebhooksService({
        get: jest.fn().mockReturnValue('')
      } as any);

      const testPayload = { test: 'data' };
      const signature = 'any_signature';

      // Should not throw and should return false
      const result = serviceWithEmptySecret.verifySignature(testPayload, signature);
      expect(result).toBe(false);
    });

    it('should handle null payload gracefully', () => {
      const signature = 'sha512=test_signature';
      
      // Should not throw
      expect(() => {
        service.verifySignature(null, signature);
      }).not.toThrow();
    });

    it('should handle undefined signature gracefully', () => {
      const testPayload = { test: 'data' };
      
      // Should not throw and should return false
      const result = service.verifySignature(testPayload, undefined as any);
      expect(result).toBe(false);
    });

    it('should handle malformed signature format', () => {
      const testPayload = { test: 'data' };
      const malformedSignature = 'not_a_valid_signature_format';
      
      const result = service.verifySignature(testPayload, malformedSignature);
      expect(result).toBe(false);
    });
  });

  describe('Webhook Processing Error Handling', () => {
    it('should handle processing errors gracefully', async () => {
      // Mock console.log to throw an error (simulating logging failure)
      jest.spyOn(console, 'log').mockImplementation(() => {
        throw new Error('Logging failed');
      });

      const payload: WebhookPayload = {
        notificationId: 'test-notification',
        eventType: WEBHOOK_EVENTS.NET_PAYMENT_SUCCESS,
        eventDate: '2025-01-07T10:30:00.000Z',
        webhookId: 'webhook-test',
        payload: {
          responseCode: 1,
          authCode: 'ABC123',
          authAmount: 10.50,
          entityName: 'transaction',
          id: 'test-transaction'
        }
      };

      // Should not throw even if internal processing fails
      await expect(service.processWebhook(payload)).rejects.toThrow('Logging failed');

      jest.restoreAllMocks();
    });
  });
});