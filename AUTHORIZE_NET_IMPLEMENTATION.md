# Authorize.Net Sandbox Implementation Guide

## Overview

This document outlines the implementation of payment flows using Authorize.Net sandbox environment in a NestJS application. The project already includes the `authorizenet` package (v1.0.10) as a dependency.

## Prerequisites

### Sandbox Account Setup
1. Create a sandbox account at: https://developer.authorize.net/hello_world/sandbox/
2. Obtain sandbox credentials:
   - API Login ID
   - Transaction Key
3. Set sandbox environment to **Live Mode** (required for proper testing)

### Environment Configuration
```typescript
// .env
AUTHORIZENET_API_LOGIN_ID=your_sandbox_login_id
AUTHORIZENET_TRANSACTION_KEY=your_sandbox_transaction_key
AUTHORIZENET_ENVIRONMENT=sandbox
```

## Implementation Architecture

### Project Structure
```
src/
├── payments/
│   ├── payments.module.ts
│   ├── payments.controller.ts
│   ├── payments.service.ts
│   ├── dto/
│   │   ├── purchase.dto.ts
│   │   ├── authorize.dto.ts
│   │   ├── capture.dto.ts
│   │   ├── refund.dto.ts
│   │   └── subscription.dto.ts
│   ├── interfaces/
│   │   ├── payment.interface.ts
│   │   └── webhook.interface.ts
│   └── guards/
│       └── webhook.guard.ts
├── webhooks/
│   ├── webhooks.module.ts
│   ├── webhooks.controller.ts
│   └── webhooks.service.ts
└── common/
    ├── config/
    │   └── authorizenet.config.ts
    ├── utils/
    │   └── idempotency.util.ts
    └── decorators/
        └── retry.decorator.ts
```

## 1. Purchase (Auth + Capture in One Step)

### Implementation
```typescript
// payments.service.ts
import * as AuthorizeNet from 'authorizenet';

@Injectable()
export class PaymentsService {
  private apiLoginId = process.env.AUTHORIZENET_API_LOGIN_ID;
  private transactionKey = process.env.AUTHORIZENET_TRANSACTION_KEY;
  private environment = AuthorizeNet.Constants.endpoint.sandbox;

  async processPurchase(purchaseDto: PurchaseDto): Promise<any> {
    const merchantAuthenticationType = new AuthorizeNet.APIContracts.MerchantAuthenticationType();
    merchantAuthenticationType.setName(this.apiLoginId);
    merchantAuthenticationType.setTransactionKey(this.transactionKey);

    const creditCard = new AuthorizeNet.APIContracts.CreditCardType();
    creditCard.setCardNumber(purchaseDto.cardNumber);
    creditCard.setExpirationDate(purchaseDto.expirationDate);
    creditCard.setCardCode(purchaseDto.cvv);

    const paymentType = new AuthorizeNet.APIContracts.PaymentType();
    paymentType.setCreditCard(creditCard);

    const transactionRequestType = new AuthorizeNet.APIContracts.TransactionRequestType();
    transactionRequestType.setTransactionType(AuthorizeNet.APIContracts.TransactionTypeEnum.AUTHCAPTURETRANSACTION);
    transactionRequestType.setPayment(paymentType);
    transactionRequestType.setAmount(purchaseDto.amount);
    transactionRequestType.setMerchantDescriptor(purchaseDto.description);

    // Add customer information
    const customerData = new AuthorizeNet.APIContracts.CustomerDataType();
    customerData.setType(AuthorizeNet.APIContracts.CustomerTypeEnum.INDIVIDUAL);
    customerData.setEmail(purchaseDto.email);
    transactionRequestType.setCustomer(customerData);

    const createRequest = new AuthorizeNet.APIContracts.CreateTransactionRequest();
    createRequest.setMerchantAuthentication(merchantAuthenticationType);
    createRequest.setTransactionRequest(transactionRequestType);

    return new Promise((resolve, reject) => {
      const ctrl = new AuthorizeNet.APIControllers.CreateTransactionController(createRequest.getJSON());
      ctrl.setEnvironment(this.environment);
      
      ctrl.execute(() => {
        const apiResponse = ctrl.getResponse();
        const response = new AuthorizeNet.APIContracts.CreateTransactionResponse(apiResponse);
        
        if (response.getMessages().getResultCode() === AuthorizeNet.APIContracts.MessageTypeEnum.OK) {
          resolve({
            success: true,
            transactionId: response.getTransactionResponse().getTransId(),
            authCode: response.getTransactionResponse().getAuthCode(),
            responseCode: response.getTransactionResponse().getResponseCode(),
            messageText: response.getTransactionResponse().getMessages().getMessage()[0].getDescription()
          });
        } else {
          reject({
            success: false,
            errorCode: response.getTransactionResponse().getErrors().getError()[0].getErrorCode(),
            errorText: response.getTransactionResponse().getErrors().getError()[0].getErrorText()
          });
        }
      });
    });
  }
}
```

### Purchase DTO
```typescript
// dto/purchase.dto.ts
import { IsNotEmpty, IsEmail, IsNumber, IsString, Matches } from 'class-validator';

export class PurchaseDto {
  @IsNotEmpty()
  @IsString()
  @Matches(/^\d{13,19}$/, { message: 'Invalid card number' })
  cardNumber: string;

  @IsNotEmpty()
  @IsString()
  @Matches(/^(0[1-9]|1[0-2])\/\d{2}$/, { message: 'Invalid expiration date format (MM/YY)' })
  expirationDate: string;

  @IsNotEmpty()
  @IsString()
  @Matches(/^\d{3,4}$/, { message: 'Invalid CVV' })
  cvv: string;

  @IsNotEmpty()
  @IsNumber({ maxDecimalPlaces: 2 })
  amount: number;

  @IsNotEmpty()
  @IsString()
  description: string;

  @IsNotEmpty()
  @IsEmail()
  email: string;
}
```

## 2. Authorize + Capture (Two-Step Process)

### Authorization
```typescript
async authorizePayment(authorizeDto: AuthorizeDto): Promise<any> {
  // Similar setup as purchase, but change transaction type
  transactionRequestType.setTransactionType(AuthorizeNet.APIContracts.TransactionTypeEnum.AUTHONLYTRANSACTION);
  
  // Return authorization details including transactionId for later capture
}
```

### Capture
```typescript
async capturePayment(captureDto: CaptureDto): Promise<any> {
  const transactionRequestType = new AuthorizeNet.APIContracts.TransactionRequestType();
  transactionRequestType.setTransactionType(AuthorizeNet.APIContracts.TransactionTypeEnum.PRIORAUTHCAPTURETRANSACTION);
  transactionRequestType.setRefTransId(captureDto.originalTransactionId);
  transactionRequestType.setAmount(captureDto.amount);

  // Execute similar to purchase flow
}
```

## 3. Cancel (Before Capture)

```typescript
async cancelAuthorization(transactionId: string): Promise<any> {
  const transactionRequestType = new AuthorizeNet.APIContracts.TransactionRequestType();
  transactionRequestType.setTransactionType(AuthorizeNet.APIContracts.TransactionTypeEnum.VOIDTRANSACTION);
  transactionRequestType.setRefTransId(transactionId);

  // Execute void transaction
}
```

## 4. Refunds (Full + Partial)

```typescript
async processRefund(refundDto: RefundDto): Promise<any> {
  const creditCard = new AuthorizeNet.APIContracts.CreditCardType();
  // Use last 4 digits of original card
  creditCard.setCardNumber(refundDto.lastFourDigits);
  creditCard.setExpirationDate('XXXX'); // Use XXXX for refunds

  const paymentType = new AuthorizeNet.APIContracts.PaymentType();
  paymentType.setCreditCard(creditCard);

  const transactionRequestType = new AuthorizeNet.APIContracts.TransactionRequestType();
  transactionRequestType.setTransactionType(AuthorizeNet.APIContracts.TransactionTypeEnum.REFUNDTRANSACTION);
  transactionRequestType.setPayment(paymentType);
  transactionRequestType.setAmount(refundDto.amount); // Full or partial amount
  transactionRequestType.setRefTransId(refundDto.originalTransactionId);

  // Execute refund transaction
}
```

## 5. Subscriptions / Recurring Billing

```typescript
async createSubscription(subscriptionDto: SubscriptionDto): Promise<any> {
  // Create customer profile first
  const customerProfile = await this.createCustomerProfile(subscriptionDto);
  
  const interval = new AuthorizeNet.APIContracts.PaymentScheduleType.Interval();
  interval.setLength(subscriptionDto.intervalLength); // e.g., 1 for monthly
  interval.setUnit(AuthorizeNet.APIContracts.ARBSubscriptionUnitEnum.MONTHS);

  const paymentSchedule = new AuthorizeNet.APIContracts.PaymentScheduleType();
  paymentSchedule.setInterval(interval);
  paymentSchedule.setStartDate(subscriptionDto.startDate);
  paymentSchedule.setTotalOccurrences(subscriptionDto.totalOccurrences || 9999);

  const arbSubscription = new AuthorizeNet.APIContracts.ARBSubscriptionType();
  arbSubscription.setPaymentSchedule(paymentSchedule);
  arbSubscription.setAmount(subscriptionDto.amount);
  arbSubscription.setProfile(customerProfile);

  const createRequest = new AuthorizeNet.APIContracts.ARBCreateSubscriptionRequest();
  createRequest.setMerchantAuthentication(merchantAuthenticationType);
  createRequest.setSubscription(arbSubscription);

  // Execute subscription creation
}
```

## 6. Idempotency & Retries

### Idempotency Utility
```typescript
// utils/idempotency.util.ts
import { createHash } from 'crypto';

export class IdempotencyUtil {
  static generateIdempotencyKey(data: any): string {
    const hash = createHash('sha256');
    hash.update(JSON.stringify(data));
    return hash.digest('hex');
  }

  static async checkDuplicateRequest(key: string): Promise<boolean> {
    // Implement Redis or database check for existing requests
    // Return true if request already processed
  }
}
```

### Retry Decorator
```typescript
// decorators/retry.decorator.ts
export function Retry(attempts: number = 3, delay: number = 1000) {
  return function (target: any, propertyName: string, descriptor: PropertyDescriptor) {
    const method = descriptor.value;

    descriptor.value = async function (...args: any[]) {
      let lastError;
      
      for (let attempt = 1; attempt <= attempts; attempt++) {
        try {
          return await method.apply(this, args);
        } catch (error) {
          lastError = error;
          
          if (attempt < attempts) {
            await new Promise(resolve => setTimeout(resolve, delay * attempt));
          }
        }
      }
      
      throw lastError;
    };
  };
}
```

### Usage in Service
```typescript
@Retry(3, 2000)
async processPurchaseWithRetry(purchaseDto: PurchaseDto): Promise<any> {
  const idempotencyKey = IdempotencyUtil.generateIdempotencyKey(purchaseDto);
  
  if (await IdempotencyUtil.checkDuplicateRequest(idempotencyKey)) {
    throw new ConflictException('Duplicate request detected');
  }
  
  return this.processPurchase(purchaseDto);
}
```

## 7. Webhooks Implementation

### Webhook Configuration
```typescript
// config/authorizenet.config.ts
export const WEBHOOK_EVENTS = {
  NET_PAYMENT_SUCCESS: 'net.payment.authcapture.succeeded',
  NET_PAYMENT_FAILED: 'net.payment.authcapture.failed',
  NET_REFUND_SUCCESS: 'net.refund.succeeded',
  NET_REFUND_FAILED: 'net.refund.failed',
  NET_SUBSCRIPTION_CREATED: 'net.subscription.created',
  NET_SUBSCRIPTION_CANCELLED: 'net.subscription.cancelled'
};
```

### Webhook Controller
```typescript
// webhooks.controller.ts
@Controller('webhooks')
export class WebhooksController {
  constructor(private readonly webhooksService: WebhooksService) {}

  @Post('authorizenet')
  @UseGuards(WebhookGuard)
  async handleAuthorizeNetWebhook(@Body() payload: any, @Headers() headers: any) {
    const signature = headers['x-anet-signature'];
    
    if (!this.webhooksService.verifySignature(payload, signature)) {
      throw new UnauthorizedException('Invalid webhook signature');
    }

    await this.webhooksService.processWebhook(payload);
    return { status: 'received' };
  }
}
```

### Webhook Service
```typescript
// webhooks.service.ts
@Injectable()
export class WebhooksService {
  verifySignature(payload: any, signature: string): boolean {
    // Implement HMAC SHA-512 signature verification
    const expectedSignature = createHmac('sha512', process.env.WEBHOOK_SECRET)
      .update(JSON.stringify(payload))
      .digest('hex');
    
    return signature.toLowerCase() === expectedSignature.toLowerCase();
  }

  async processWebhook(payload: any): Promise<void> {
    const eventType = payload.eventType;
    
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
      // Handle other events
    }
  }

  private async handlePaymentSuccess(payload: any): Promise<void> {
    // Update order status, send confirmation emails, etc.
  }
}
```

## Testing with Sandbox

### Test Credit Cards
```typescript
// Only work in sandbox environment
const TEST_CARDS = {
  VISA: '4111111111111111',
  MASTERCARD: '5424000000000015',
  AMEX: '378282246310005',
  DISCOVER: '6011111111111117'
};

// Test expiration: Any date after today
// Test CVV: Any 3-4 digit number
```

### Test Scenarios
1. **Successful Transactions**: Use amounts under $100
2. **Declined Transactions**: Use amounts over $100
3. **eCheck Limit**: Monthly limit of $5000 in sandbox

## Error Handling

### Common Response Codes
- `1` - Approved
- `2` - Declined
- `3` - Error
- `4` - Held for Review

### Implementation
```typescript
async handleTransactionResponse(response: any): Promise<any> {
  const responseCode = response.getTransactionResponse().getResponseCode();
  
  switch (responseCode) {
    case '1':
      return { status: 'approved', ...response };
    case '2':
      throw new BadRequestException('Transaction declined');
    case '3':
      throw new BadRequestException('Transaction error');
    case '4':
      return { status: 'held_for_review', ...response };
    default:
      throw new InternalServerErrorException('Unknown response code');
  }
}
```

## Security Best Practices

1. **Environment Variables**: Store all credentials in environment variables
2. **HTTPS Only**: All webhook endpoints must use HTTPS
3. **Signature Verification**: Always verify webhook signatures
4. **Rate Limiting**: Implement rate limiting on payment endpoints
5. **Input Validation**: Validate all input data thoroughly
6. **Logging**: Log all transactions for audit purposes (without sensitive data)

## Deployment Checklist

- [ ] Sandbox credentials configured
- [ ] Webhook endpoints registered in Authorize.Net merchant interface
- [ ] SSL certificate installed
- [ ] Rate limiting implemented
- [ ] Error monitoring configured
- [ ] Database backup strategy in place
- [ ] Test all payment flows end-to-end

## API Endpoints Summary

```typescript
// Payment endpoints
POST /api/payments/purchase          // One-step purchase
POST /api/payments/authorize         // Authorization only
POST /api/payments/capture           // Capture authorized payment
POST /api/payments/cancel            // Cancel authorization
POST /api/payments/refund            // Process refund
POST /api/payments/subscriptions     // Create subscription

// Webhook endpoints
POST /webhooks/authorizenet          // Receive Authorize.Net webhooks
```

This implementation provides a comprehensive foundation for all required Authorize.Net payment flows with proper error handling, security, and testing capabilities.