# Authorize.Net Payment API Specification

## Overview

This API provides comprehensive payment processing capabilities using Authorize.Net sandbox environment. It supports all major payment flows including purchases, authorizations, captures, refunds, subscriptions, and webhook notifications.

**Base URL**: `http://localhost:3000`  
**API Version**: v1  
**Content-Type**: `application/json`  

## Authentication

The API uses Authorize.Net sandbox credentials configured via environment variables. No additional authentication is required for API endpoints (except webhooks which use HMAC signature verification).

## Payment Endpoints

### 1. Purchase (Auth + Capture)

**Endpoint**: `POST /api/payments/purchase`  
**Description**: Processes a single-step payment transaction (authorization + capture combined)

#### Request Body
```json
{
  "cardNumber": "4111111111111111",
  "expirationDate": "12/25",
  "cvv": "123",
  "amount": 10.50,
  "description": "Test Purchase Transaction",
  "email": "test@example.com"
}
```

#### Request Parameters
| Parameter | Type | Required | Description | Validation |
|-----------|------|----------|-------------|------------|
| `cardNumber` | string | Yes | Credit card number | 13-19 digits |
| `expirationDate` | string | Yes | Card expiration date | MM/YY format |
| `cvv` | string | Yes | Card verification value | 3-4 digits |
| `amount` | number | Yes | Transaction amount | Max 2 decimal places |
| `description` | string | Yes | Transaction description | Any string |
| `email` | string | Yes | Customer email | Valid email format |

#### Success Response (200)
```json
{
  "success": true,
  "transactionId": "80044331272",
  "authCode": "ABC123",
  "responseCode": "1",
  "messageText": "Transaction successful"
}
```

#### Error Response (400/500)
```json
{
  "success": false,
  "errorCode": "27",
  "errorText": "Transaction declined"
}
```

---

### 2. Authorization Only

**Endpoint**: `POST /api/payments/authorize`  
**Description**: Authorizes a payment without capturing funds (two-step process - part 1)

#### Request Body
```json
{
  "cardNumber": "4111111111111111",
  "expirationDate": "12/25",
  "cvv": "123",
  "amount": 25.00,
  "description": "Test Authorization",
  "email": "test@example.com"
}
```

#### Request Parameters
Same as Purchase endpoint.

#### Success Response (200)
```json
{
  "success": true,
  "transactionId": "80044331271",
  "authCode": "XYZ789",
  "responseCode": "1",
  "messageText": "Authorization successful"
}
```

---

### 3. Capture Payment

**Endpoint**: `POST /api/payments/capture`  
**Description**: Captures funds from a previously authorized transaction (two-step process - part 2)

#### Request Body
```json
{
  "originalTransactionId": "80044331271",
  "amount": 25.00
}
```

#### Request Parameters
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `originalTransactionId` | string | Yes | ID from authorization response |
| `amount` | number | Yes | Amount to capture (≤ authorized amount) |

#### Success Response (200)
```json
{
  "success": true,
  "transactionId": "80044331273",
  "authCode": "DEF456",
  "responseCode": "1",
  "messageText": "Capture successful"
}
```

---

### 4. Cancel Authorization

**Endpoint**: `POST /api/payments/cancel/{transactionId}`  
**Description**: Voids/cancels a previously authorized transaction before capture

#### Path Parameters
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `transactionId` | string | Yes | ID of transaction to cancel |

#### Success Response (200)
```json
{
  "success": true,
  "transactionId": "80044331271",
  "responseCode": "1",
  "messageText": "Authorization cancelled"
}
```

---

### 5. Process Refund

**Endpoint**: `POST /api/payments/refund`  
**Description**: Issues a full or partial refund for a completed transaction

#### Request Body
```json
{
  "originalTransactionId": "80044331272",
  "amount": 10.50,
  "lastFourDigits": "1111"
}
```

#### Request Parameters
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `originalTransactionId` | string | Yes | ID of transaction to refund |
| `amount` | number | Yes | Refund amount (≤ original amount) |
| `lastFourDigits` | string | Yes | Last 4 digits of original card |

#### Success Response (200)
```json
{
  "success": true,
  "transactionId": "80044331274",
  "responseCode": "1",
  "messageText": "Refund processed"
}
```

---

### 6. Create Subscription

**Endpoint**: `POST /api/payments/subscriptions`  
**Description**: Creates a recurring billing subscription

#### Request Body
```json
{
  "cardNumber": "4111111111111111",
  "expirationDate": "12/25",
  "cvv": "123",
  "amount": 29.99,
  "description": "Monthly Subscription",
  "email": "subscriber@example.com",
  "firstName": "John",
  "lastName": "Doe",
  "intervalLength": 1,
  "startDate": "2025-01-01",
  "totalOccurrences": 12
}
```

#### Request Parameters
| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `cardNumber` | string | Yes | Credit card number |
| `expirationDate` | string | Yes | Card expiration date |
| `cvv` | string | Yes | Card verification value |
| `amount` | number | Yes | Recurring payment amount |
| `description` | string | Yes | Subscription description |
| `email` | string | Yes | Customer email |
| `firstName` | string | Yes | Customer first name |
| `lastName` | string | Yes | Customer last name |
| `intervalLength` | number | Yes | Billing interval (1 = monthly) |
| `startDate` | string | Yes | Start date (YYYY-MM-DD) |
| `totalOccurrences` | number | No | Total payments (default: 9999) |

#### Success Response (200)
```json
{
  "success": true,
  "subscriptionId": "SUB_12345",
  "customerProfileId": "CUST_67890",
  "paymentProfileId": "PAY_54321"
}
```

---

## Webhook Endpoint

### Authorize.Net Webhook Handler

**Endpoint**: `POST /webhooks/authorizenet`  
**Description**: Receives and processes webhook notifications from Authorize.Net

#### Required Headers
| Header | Description |
|--------|-------------|
| `Content-Type` | application/json |
| `X-ANET-Signature` | HMAC SHA-512 signature for verification |

#### Request Body
```json
{
  "notificationId": "test-notification-123",
  "eventType": "net.payment.authcapture.succeeded",
  "eventDate": "2025-01-07T10:30:00.000Z",
  "webhookId": "webhook-123",
  "payload": {
    "responseCode": 1,
    "authCode": "ABC123",
    "avsResponse": "Y",
    "authAmount": 10.50,
    "entityName": "transaction",
    "id": "test-transaction-456"
  }
}
```

#### Supported Event Types
- `net.payment.authcapture.succeeded`
- `net.payment.authcapture.failed`
- `net.refund.succeeded`
- `net.refund.failed`
- `net.subscription.created`
- `net.subscription.cancelled`

#### Success Response (200)
```json
{
  "status": "received",
  "notificationId": "test-notification-123",
  "eventType": "net.payment.authcapture.succeeded"
}
```

#### Error Response (401)
```json
{
  "statusCode": 401,
  "message": "Invalid webhook signature",
  "error": "Unauthorized"
}
```

---

## Common Response Codes

### Authorize.Net Response Codes
| Code | Description |
|------|-------------|
| 1 | Approved |
| 2 | Declined |
| 3 | Error |
| 4 | Held for Review |

### HTTP Status Codes
| Status | Description |
|--------|-------------|
| 200 | Success |
| 400 | Bad Request (validation error) |
| 401 | Unauthorized (webhook signature invalid) |
| 409 | Conflict (duplicate request detected) |
| 500 | Internal Server Error |

---

## Error Handling

### Validation Errors
```json
{
  "statusCode": 400,
  "message": [
    "cardNumber must match /^\\d{13,19}$/ pattern",
    "email must be an email"
  ],
  "error": "Bad Request"
}
```

### Transaction Errors
```json
{
  "success": false,
  "errorCode": "27",
  "errorText": "Transaction declined"
}
```

### System Errors
```json
{
  "statusCode": 500,
  "message": "Internal server error",
  "error": "Internal Server Error"
}
```

---

## Testing Information

### Test Credit Cards (Sandbox Only)
| Card Type | Number | Use Case |
|-----------|--------|----------|
| Visa | 4111111111111111 | Success transactions |
| Mastercard | 5424000000000015 | Success transactions |
| American Express | 378282246310005 | Success transactions |
| Discover | 6011111111111117 | Success transactions |

### Test Scenarios
| Amount Range | Expected Result |
|--------------|-----------------|
| < $100 | Success (approved) |
| > $100 | Decline |
| $0.05 | Specific error scenarios |

### Test Data Guidelines
- **Expiration Date**: Use any future date (MM/YY format)
- **CVV**: Any 3-4 digit number
- **Email**: Any valid email format
- **Names**: Any string values

---

## Rate Limiting

- **General Endpoints**: 100 requests per minute per IP
- **Webhook Endpoint**: 1000 requests per minute (high volume expected)

---

## Idempotency

### Automatic Duplicate Detection
- All payment endpoints implement automatic idempotency
- Duplicate requests return cached response within 24 hours
- Based on SHA-256 hash of request payload

### Retry Logic
- Automatic retry for network failures (3 attempts)
- Exponential backoff delay
- No retry for 4xx client errors

---

## Security

### Input Validation
- All card numbers validated for format
- Amount validation (2 decimal places max)
- Email format validation
- Required field validation

### Webhook Security
- HMAC SHA-512 signature verification
- Request timestamp validation
- Payload integrity checking

---

## Environment Configuration

Required environment variables:
```env
AUTHORIZENET_API_LOGIN_ID=your_sandbox_login_id
AUTHORIZENET_TRANSACTION_KEY=your_sandbox_transaction_key
AUTHORIZENET_ENVIRONMENT=sandbox
WEBHOOK_SECRET=your_webhook_secret_key
```

---

## SDKs and Integration

### cURL Example
```bash
curl -X POST http://localhost:3000/api/payments/purchase \
  -H "Content-Type: application/json" \
  -d '{
    "cardNumber": "4111111111111111",
    "expirationDate": "12/25",
    "cvv": "123",
    "amount": 10.50,
    "description": "Test Purchase",
    "email": "test@example.com"
  }'
```

### JavaScript Example
```javascript
const response = await fetch('http://localhost:3000/api/payments/purchase', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    cardNumber: '4111111111111111',
    expirationDate: '12/25',
    cvv: '123',
    amount: 10.50,
    description: 'Test Purchase',
    email: 'test@example.com'
  })
});

const result = await response.json();
```

---

## Support and Documentation

- **Base Implementation**: NestJS with TypeScript
- **Payment Provider**: Authorize.Net Sandbox
- **Validation**: class-validator and class-transformer
- **Testing**: Jest with comprehensive test suite
- **Documentation**: OpenAPI/Swagger available at `/api`

---

**Last Updated**: January 2025  
**API Version**: 1.0.0  
**Environment**: Sandbox/Development