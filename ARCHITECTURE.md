# Payment API Architecture Documentation

## Table of Contents

1. [API Endpoints](#api-endpoints)
2. [Payment Flows Overview](#payment-flows-overview)
3. [Database Schema & Entity Relationships](#database-schema--entity-relationships)
4. [Design Trade-offs](#design-trade-offs)
5. [Compliance Considerations](#compliance-considerations)

---

## API Endpoints

### Payment Operations

#### 1. Process Purchase Transaction
```http
POST /payments/purchase
Content-Type: application/json
x-correlation-id: optional-uuid

{
  "amount": 29.99,
  "cardNumber": "4111111111111111",
  "expiryDate": "12/25",
  "cvv": "123",
  "email": "customer@example.com",
  "firstName": "John",
  "lastName": "Doe",
  "address": "123 Main St",
  "city": "Anytown",
  "state": "CA",
  "zipCode": "12345",
  "idempotencyKey": "unique-key-123"
}
```

**Response:**
```json
{
  "success": true,
  "transactionId": "60123456789",
  "correlationId": "550e8400-e29b-41d4-a716-446655440000",
  "status": "approved",
  "message": "Transaction processed successfully",
  "amount": 29.99,
  "authCode": "ABC123",
  "timestamp": "2023-01-01T12:00:00Z"
}
```

#### 2. Authorize Payment
```http
POST /payments/authorize
Content-Type: application/json

{
  "amount": 100.00,
  "cardNumber": "4111111111111111",
  "expiryDate": "12/25",
  "cvv": "123",
  "email": "customer@example.com",
  "firstName": "Jane",
  "lastName": "Smith"
}
```

#### 3. Capture Authorized Payment
```http
POST /payments/capture/60123456790
Content-Type: application/json

{
  "amount": 75.00
}
```

#### 4. Refund Transaction
```http
POST /payments/refund/60123456789
Content-Type: application/json

{
  "amount": 15.00,
  "reason": "Customer request"
}
```

#### 5. Void Transaction
```http
POST /payments/void/60123456789
Content-Type: application/json

{
  "reason": "Duplicate transaction"
}
```

### Subscription Management

#### 1. Create Subscription
```http
POST /subscriptions
Content-Type: application/json

{
  "amount": 29.99,
  "interval": "monthly",
  "startDate": "2023-02-01",
  "cardNumber": "4111111111111111",
  "expiryDate": "12/25",
  "cvv": "123",
  "customerProfile": {
    "email": "subscriber@example.com",
    "firstName": "Alice",
    "lastName": "Johnson"
  }
}
```

#### 2. Get Subscription Details
```http
GET /subscriptions/sub_123456789
```

#### 3. Update Subscription
```http
PUT /subscriptions/sub_123456789
Content-Type: application/json

{
  "amount": 39.99,
  "status": "active"
}
```

#### 4. Cancel Subscription
```http
DELETE /subscriptions/sub_123456789
```

### Webhook Endpoints

#### Authorize.Net Webhook
```http
POST /webhooks/authorize-net
Content-Type: application/json
X-ANET-Signature: sha512=webhook_signature

{
  "notificationId": "550e8400-e29b-41d4-a716-446655440000",
  "eventType": "net.authorize.payment.authcapture.created",
  "eventDate": "2023-01-01T12:00:00.000Z",
  "webhookId": "webhook_id_123",
  "payload": {
    "responseCode": 1,
    "authCode": "ABC123",
    "avsResultCode": "Y",
    "cvvResultCode": "P",
    "cavvResultCode": "",
    "transId": "60123456789",
    "refTransID": "",
    "transHash": "transaction_hash",
    "testRequest": "0",
    "accountNumber": "XXXX1111",
    "entryMode": "Keyed",
    "accountType": "Visa"
  }
}
```

### Monitoring Endpoints

#### Health Check
```http
GET /health

Response: 200 OK
{
  "status": "ok",
  "timestamp": "2023-01-01T12:00:00Z",
  "uptime": 86400,
  "version": "1.0.0"
}
```

#### Readiness Probe
```http
GET /health/readiness

Response: 200 OK
{
  "status": "ready",
  "checks": {
    "database": "connected",
    "redis": "connected",
    "authorizeNet": "reachable"
  }
}
```

#### Liveness Probe
```http
GET /health/liveness

Response: 200 OK
{
  "status": "alive",
  "timestamp": "2023-01-01T12:00:00Z"
}
```

#### Metrics Endpoint
```http
GET /metrics
Accept: text/plain

# HELP payment_api_payment_transactions_total Total number of payment transactions
# TYPE payment_api_payment_transactions_total counter
payment_api_payment_transactions_total{type="purchase",status="success"} 1234
payment_api_payment_transactions_total{type="purchase",status="failed"} 56
```

---

## Payment Flows Overview

### 1. Direct Purchase Flow
```mermaid
sequenceDiagram
    participant Client
    participant API
    participant AuthorizeNet
    participant DB
    participant Logs

    Client->>API: POST /payments/purchase
    API->>API: Generate correlation ID
    API->>API: Validate payment data
    API->>API: Check idempotency
    API->>Logs: Log payment initiated
    API->>AuthorizeNet: Submit payment request
    AuthorizeNet->>API: Transaction response
    API->>DB: Store transaction record
    API->>Logs: Log payment completed/failed
    API->>Client: Payment response
```

### 2. Authorize & Capture Flow
```mermaid
sequenceDiagram
    participant Client
    participant API
    participant AuthorizeNet
    participant DB

    Client->>API: POST /payments/authorize
    API->>AuthorizeNet: Authorization request
    AuthorizeNet->>API: Auth response (hold funds)
    API->>DB: Store auth transaction
    API->>Client: Authorization confirmed

    Note over Client,DB: Later (within 30 days)

    Client->>API: POST /payments/capture/{id}
    API->>AuthorizeNet: Capture request
    AuthorizeNet->>API: Capture response
    API->>DB: Update transaction status
    API->>Client: Capture confirmed
```

### 3. Subscription Flow
```mermaid
sequenceDiagram
    participant Client
    participant API
    participant AuthorizeNet
    participant DB
    participant Scheduler

    Client->>API: POST /subscriptions
    API->>AuthorizeNet: Create customer profile
    API->>AuthorizeNet: Create subscription
    API->>DB: Store subscription details
    API->>Scheduler: Schedule recurring billing
    API->>Client: Subscription created

    Note over Scheduler,DB: Recurring charges

    Scheduler->>AuthorizeNet: Process recurring payment
    AuthorizeNet->>Scheduler: Payment result
    Scheduler->>DB: Update payment history
    Scheduler->>API: Webhook notification
```

### 4. Webhook Processing Flow
```mermaid
sequenceDiagram
    participant AuthorizeNet
    participant API
    participant DB
    participant Logs
    participant EventBus

    AuthorizeNet->>API: POST /webhooks/authorize-net
    API->>API: Verify webhook signature
    API->>API: Parse event payload
    API->>DB: Update transaction status
    API->>Logs: Log webhook event
    API->>EventBus: Publish domain event
    API->>AuthorizeNet: 200 OK acknowledgment
```

### 5. Error Handling & Retry Flow
```mermaid
sequenceDiagram
    participant Client
    participant API
    participant AuthorizeNet
    participant RetryService

    Client->>API: Payment request
    API->>AuthorizeNet: Transaction request
    AuthorizeNet->>API: Network timeout
    API->>RetryService: Schedule retry (attempt 1)
    RetryService->>AuthorizeNet: Retry request
    AuthorizeNet->>RetryService: Temporary error
    RetryService->>RetryService: Exponential backoff
    RetryService->>AuthorizeNet: Final retry (attempt 3)
    AuthorizeNet->>RetryService: Success
    RetryService->>API: Final result
    API->>Client: Success response
```

---

## Database Schema & Entity Relationships

### Core Entities

#### 1. Transactions Table
```sql
CREATE TABLE transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    transaction_id VARCHAR(50) UNIQUE NOT NULL, -- Authorize.Net transaction ID
    correlation_id UUID NOT NULL,
    type VARCHAR(20) NOT NULL, -- 'purchase', 'authorize', 'capture', 'refund', 'void'
    status VARCHAR(20) NOT NULL, -- 'pending', 'approved', 'declined', 'error'
    amount DECIMAL(10,2) NOT NULL,
    currency CHAR(3) DEFAULT 'USD',
    auth_code VARCHAR(20),
    
    -- Customer Information (encrypted)
    customer_email VARCHAR(255),
    customer_first_name VARCHAR(100),
    customer_last_name VARCHAR(100),
    
    -- Card Information (tokenized/encrypted)
    card_last_four CHAR(4),
    card_type VARCHAR(20), -- 'Visa', 'MasterCard', etc.
    card_token VARCHAR(255), -- Tokenized card reference
    
    -- Address Information
    billing_address JSONB,
    
    -- Gateway Information
    gateway_response JSONB, -- Full Authorize.Net response
    gateway_reference VARCHAR(100), -- Reference transaction ID
    
    -- Audit Fields
    idempotency_key VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_by VARCHAR(100),
    
    -- Indexes
    INDEX idx_transactions_transaction_id (transaction_id),
    INDEX idx_transactions_correlation_id (correlation_id),
    INDEX idx_transactions_type_status (type, status),
    INDEX idx_transactions_created_at (created_at),
    INDEX idx_transactions_idempotency (idempotency_key),
    INDEX idx_transactions_customer_email (customer_email)
);
```

#### 2. Subscriptions Table
```sql
CREATE TABLE subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    subscription_id VARCHAR(50) UNIQUE NOT NULL, -- Authorize.Net subscription ID
    customer_profile_id VARCHAR(50) NOT NULL, -- Authorize.Net customer profile ID
    payment_profile_id VARCHAR(50) NOT NULL, -- Authorize.Net payment profile ID
    
    -- Subscription Details
    name VARCHAR(255),
    amount DECIMAL(10,2) NOT NULL,
    currency CHAR(3) DEFAULT 'USD',
    interval_length INTEGER NOT NULL DEFAULT 1,
    interval_unit VARCHAR(10) NOT NULL, -- 'days', 'months'
    
    -- Status and Dates
    status VARCHAR(20) NOT NULL, -- 'active', 'suspended', 'cancelled', 'expired'
    start_date DATE NOT NULL,
    end_date DATE,
    next_billing_date DATE,
    total_occurrences INTEGER,
    trial_occurrences INTEGER,
    
    -- Customer Information
    customer_email VARCHAR(255) NOT NULL,
    customer_profile JSONB,
    
    -- Audit Fields
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    cancelled_at TIMESTAMP WITH TIME ZONE,
    
    INDEX idx_subscriptions_subscription_id (subscription_id),
    INDEX idx_subscriptions_customer_email (customer_email),
    INDEX idx_subscriptions_status (status),
    INDEX idx_subscriptions_next_billing (next_billing_date)
);
```

#### 3. Webhook Events Table
```sql
CREATE TABLE webhook_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id VARCHAR(100) UNIQUE NOT NULL, -- Authorize.Net notification ID
    event_type VARCHAR(100) NOT NULL,
    webhook_id VARCHAR(50) NOT NULL,
    
    -- Processing Status
    status VARCHAR(20) DEFAULT 'pending', -- 'pending', 'processed', 'failed'
    processed_at TIMESTAMP WITH TIME ZONE,
    retry_count INTEGER DEFAULT 0,
    
    -- Event Data
    payload JSONB NOT NULL,
    signature VARCHAR(255) NOT NULL,
    
    -- Related Transaction
    related_transaction_id VARCHAR(50),
    related_subscription_id VARCHAR(50),
    
    -- Audit Fields
    received_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    INDEX idx_webhook_events_event_id (event_id),
    INDEX idx_webhook_events_type_status (event_type, status),
    INDEX idx_webhook_events_transaction (related_transaction_id),
    INDEX idx_webhook_events_received_at (received_at)
);
```

#### 4. Audit Logs Table
```sql
CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    correlation_id UUID NOT NULL,
    
    -- Event Information
    event_type VARCHAR(50) NOT NULL, -- 'payment_initiated', 'payment_completed', etc.
    resource_type VARCHAR(50) NOT NULL, -- 'transaction', 'subscription', 'webhook'
    resource_id VARCHAR(100),
    
    -- User and System Context
    user_id VARCHAR(100),
    ip_address INET,
    user_agent TEXT,
    request_id VARCHAR(100),
    
    -- Change Information
    action VARCHAR(20) NOT NULL, -- 'CREATE', 'UPDATE', 'DELETE', 'VIEW'
    old_values JSONB,
    new_values JSONB,
    
    -- Metadata
    metadata JSONB,
    
    -- Timestamp
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    INDEX idx_audit_logs_correlation_id (correlation_id),
    INDEX idx_audit_logs_event_type (event_type),
    INDEX idx_audit_logs_resource (resource_type, resource_id),
    INDEX idx_audit_logs_created_at (created_at)
);
```

### Entity Relationships

```mermaid
erDiagram
    TRANSACTIONS {
        uuid id PK
        varchar transaction_id UK
        uuid correlation_id
        varchar type
        varchar status
        decimal amount
        varchar customer_email
        varchar idempotency_key
        timestamp created_at
    }
    
    SUBSCRIPTIONS {
        uuid id PK
        varchar subscription_id UK
        varchar customer_profile_id
        decimal amount
        varchar status
        varchar customer_email
        date next_billing_date
        timestamp created_at
    }
    
    WEBHOOK_EVENTS {
        uuid id PK
        varchar event_id UK
        varchar event_type
        varchar status
        jsonb payload
        varchar related_transaction_id
        varchar related_subscription_id
        timestamp received_at
    }
    
    AUDIT_LOGS {
        uuid id PK
        uuid correlation_id
        varchar event_type
        varchar resource_type
        varchar resource_id
        varchar action
        jsonb metadata
        timestamp created_at
    }
    
    TRANSACTIONS ||--o{ WEBHOOK_EVENTS : "related_transaction_id"
    SUBSCRIPTIONS ||--o{ WEBHOOK_EVENTS : "related_subscription_id"
    TRANSACTIONS ||--o{ AUDIT_LOGS : "resource_id"
    SUBSCRIPTIONS ||--o{ AUDIT_LOGS : "resource_id"
    WEBHOOK_EVENTS ||--o{ AUDIT_LOGS : "resource_id"
```

---

## Design Trade-offs

### 1. Synchronous vs Asynchronous Processing

#### **Decision: Hybrid Approach**

**Synchronous Operations:**
- Direct payment processing (Purchase, Authorize, Capture)
- Refunds and voids
- Real-time customer-facing operations

**Asynchronous Operations:**
- Webhook processing
- Audit log writing
- Metrics collection
- Subscription billing

**Rationale:**
```typescript
// Synchronous payment processing for immediate feedback
@Post('purchase')
async processPurchase(@Body() dto: PurchaseDto): Promise<PaymentResponse> {
  // Customer needs immediate confirmation
  return await this.paymentsService.processPurchase(dto);
}

// Asynchronous webhook processing to avoid blocking Authorize.Net
@Post('webhooks/authorize-net')
async handleWebhook(@Body() payload: any): Promise<void> {
  // Process in background to respond quickly to Authorize.Net
  this.webhookQueue.add('process-webhook', payload);
  return; // Return 200 immediately
}
```

**Trade-offs:**
- **Pros**: Better user experience, system resilience, decoupled processing
- **Cons**: Complexity in state management, eventual consistency challenges

### 2. Retry Strategies

#### **Decision: Exponential Backoff with Circuit Breaker**

```typescript
@Retry(3, 2000) // 3 retries with 2-second base delay
async callAuthorizeNet(request: any): Promise<any> {
  try {
    return await this.authorizeNetClient.processRequest(request);
  } catch (error) {
    if (this.isRetryableError(error)) {
      throw error; // Will be retried
    }
    throw new NonRetryableError(error); // Won't be retried
  }
}
```

**Strategy Details:**
- **Retryable Errors**: Network timeouts, temporary service unavailability (5xx errors)
- **Non-Retryable Errors**: Authentication failures (401), bad requests (400), declined payments
- **Backoff Formula**: `delay = baseDelay * (2 ^ attemptNumber) + jitter`

**Trade-offs:**
- **Pros**: Handles transient failures, prevents system overload
- **Cons**: Increased latency for failed requests, complex error handling

### 3. Caching Strategy

#### **Decision: Multi-Level Caching**

```typescript
// Redis for idempotency keys (short-term)
@Injectable()
export class IdempotencyUtil {
  constructor(@Inject('REDIS') private redis: Redis) {}
  
  async checkIdempotency(key: string): Promise<any> {
    return await this.redis.get(key); // TTL: 24 hours
  }
}

// In-memory for frequently accessed data (application level)
@Injectable()
export class ConfigService {
  private configCache = new Map(); // LRU cache for config values
}
```

**Caching Layers:**
1. **Application Level**: Configuration, lookup tables
2. **Redis Level**: Session data, idempotency keys, temporary data
3. **Database Level**: Query result caching, connection pooling

**Trade-offs:**
- **Pros**: Improved performance, reduced database load
- **Cons**: Cache invalidation complexity, memory usage, potential stale data

### 4. Data Persistence Strategy

#### **Decision: Event Sourcing + CQRS Pattern**

```typescript
// Command side - write operations
@Injectable()
export class PaymentCommandService {
  async processPayment(command: ProcessPaymentCommand): Promise<void> {
    const event = new PaymentProcessedEvent(command);
    await this.eventStore.append(command.aggregateId, event);
    await this.eventPublisher.publish(event);
  }
}

// Query side - read operations
@Injectable()
export class PaymentQueryService {
  async getPaymentHistory(customerId: string): Promise<Payment[]> {
    return await this.readModel.getPaymentsByCustomer(customerId);
  }
}
```

**Implementation:**
- **Commands**: Write operations that change state
- **Events**: Immutable facts that have occurred
- **Projections**: Materialized views optimized for queries

**Trade-offs:**
- **Pros**: Complete audit trail, scalable reads, temporal queries
- **Cons**: Increased complexity, eventual consistency, storage overhead

### 5. Security Architecture

#### **Decision: Defense in Depth**

```typescript
// Multiple security layers
@Controller('payments')
@UseGuards(AuthGuard, RateLimitGuard)
@UseInterceptors(EncryptionInterceptor)
export class PaymentsController {
  
  @Post('purchase')
  @ValidateRequest(PurchaseDto)
  @AuditLog('PAYMENT_INITIATED')
  async processPurchase(@Body() dto: PurchaseDto): Promise<PaymentResponse> {
    // Payment processing with encrypted sensitive data
  }
}
```

**Security Layers:**
1. **Network Level**: TLS encryption, VPN access
2. **Application Level**: Authentication, authorization, input validation
3. **Data Level**: Field-level encryption, tokenization
4. **Audit Level**: Comprehensive logging, monitoring

**Trade-offs:**
- **Pros**: Comprehensive protection, compliance readiness
- **Cons**: Performance impact, complexity, development overhead

### 6. Monitoring & Observability

#### **Decision: Distributed Tracing + Structured Logging**

```typescript
@Injectable()
export class PaymentsService {
  async processPurchase(dto: PurchaseDto): Promise<PaymentResponse> {
    const correlationId = this.traceService.getCorrelationId();
    
    this.logger.logPaymentEvent('initiated', {
      correlationId,
      amount: dto.amount,
      cardType: this.getCardType(dto.cardNumber)
    });
    
    // Process payment with tracing
    const result = await this.processWithTracing(dto, correlationId);
    
    this.metricsService.recordPaymentMetrics(result);
    return result;
  }
}
```

**Observability Stack:**
- **Tracing**: UUID correlation IDs across all services
- **Logging**: Structured JSON logs with correlation context
- **Metrics**: Prometheus metrics for business and technical KPIs
- **Monitoring**: Grafana dashboards, alerting rules

**Trade-offs:**
- **Pros**: Excellent debugging capabilities, performance insights
- **Cons**: Storage costs, performance overhead, complexity

---

## Compliance Considerations

### 1. PCI DSS Compliance

#### **Current Implementation Status**

**PCI DSS Requirements Addressed:**

1. **Requirement 1 & 2: Network Security**
   - ✅ Firewall configuration via Docker network isolation
   - ✅ Default passwords changed in all systems
   - ✅ Network segmentation implemented

2. **Requirement 3 & 4: Data Protection**
   - ✅ Cardholder data encryption at rest (database level)
   - ✅ Cardholder data encryption in transit (TLS 1.2+)
   - ⚠️ **Gap**: Card tokenization not fully implemented
   - ⚠️ **Gap**: Key management system needed

```typescript
// Current encryption implementation
@Injectable()
export class EncryptionService {
  private readonly algorithm = 'aes-256-gcm';
  
  encrypt(data: string): string {
    // Field-level encryption for sensitive data
    const cipher = crypto.createCipher(this.algorithm, this.encryptionKey);
    return cipher.update(data, 'utf8', 'hex') + cipher.final('hex');
  }
}
```

3. **Requirement 6: Secure Development**
   - ✅ Secure coding practices implemented
   - ✅ Input validation on all endpoints
   - ✅ Regular security testing (unit tests)
   - ⚠️ **Gap**: Automated security scanning needed

4. **Requirement 8 & 7: Access Control**
   - ✅ Unique user IDs for system access
   - ✅ Role-based access control framework
   - ⚠️ **Gap**: Multi-factor authentication not implemented

5. **Requirement 10 & 9: Monitoring & Physical Security**
   - ✅ Comprehensive audit logging
   - ✅ Log monitoring and analysis
   - ✅ Container security (no physical access)

#### **Recommended PCI DSS Enhancements**

```typescript
// Enhanced tokenization service
@Injectable()
export class TokenizationService {
  async tokenizeCard(cardData: CardData): Promise<string> {
    // Use Authorize.Net's tokenization service
    return await this.authorizeNetClient.createCustomerPaymentProfile({
      customerProfileId: cardData.customerId,
      paymentProfile: {
        billTo: cardData.billingAddress,
        payment: {
          creditCard: {
            cardNumber: cardData.cardNumber,
            expirationDate: cardData.expiryDate
          }
        }
      }
    });
  }
}
```

### 2. Secrets Management

#### **Current Implementation**

```yaml
# Docker secrets approach
version: '3.8'
services:
  payment-api:
    secrets:
      - authorizenet_api_key
      - authorizenet_transaction_key
      - database_password
      - jwt_secret

secrets:
  authorizenet_api_key:
    external: true
  authorizenet_transaction_key:
    external: true
```

#### **Recommended Enhancements**

```typescript
// HashiCorp Vault integration
@Injectable()
export class SecretsService {
  async getSecret(path: string): Promise<string> {
    const response = await this.vaultClient.read(path);
    return response.data.value;
  }
  
  async rotateSecret(path: string): Promise<void> {
    // Automatic secret rotation
    const newSecret = this.generateSecret();
    await this.vaultClient.write(path, { value: newSecret });
    await this.notifyServices(path, newSecret);
  }
}
```

### 3. Rate Limiting & DDoS Protection

#### **Current Implementation**

```typescript
// Nginx rate limiting
location /api/payments {
    limit_req zone=payment_api burst=10 nodelay;
    limit_req_status 429;
}

// Application-level rate limiting
@Injectable()
export class RateLimitGuard implements CanActivate {
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const key = this.getClientKey(request);
    
    const currentCount = await this.redis.incr(key);
    if (currentCount === 1) {
      await this.redis.expire(key, 60); // 1-minute window
    }
    
    return currentCount <= 100; // 100 requests per minute
  }
}
```

#### **Rate Limiting Strategy**

| Endpoint Type | Rate Limit | Window | Burst Allowed |
|---------------|------------|--------|---------------|
| Payment API | 100/min | 1 minute | 10 requests |
| Webhook API | 1000/min | 1 minute | 50 requests |
| Health Check | No limit | - | - |
| Metrics | 60/min | 1 minute | 5 requests |

### 4. Audit Logging Requirements

#### **Current Implementation**

```typescript
@Injectable()
export class AuditService {
  async logEvent(event: AuditEvent): Promise<void> {
    const auditLog = {
      id: uuidv4(),
      correlationId: event.correlationId,
      eventType: event.type,
      resourceType: event.resourceType,
      resourceId: event.resourceId,
      userId: event.userId,
      ipAddress: event.ipAddress,
      userAgent: event.userAgent,
      action: event.action,
      oldValues: event.oldValues ? this.sanitizeData(event.oldValues) : null,
      newValues: event.newValues ? this.sanitizeData(event.newValues) : null,
      metadata: event.metadata,
      createdAt: new Date()
    };
    
    await this.auditRepository.save(auditLog);
    await this.logStream.publish(auditLog); // Real-time streaming
  }
}
```

#### **Audit Log Categories**

1. **Authentication Events**
   - Login attempts (success/failure)
   - Token generation/validation
   - Permission changes

2. **Payment Events**
   - Transaction initiation
   - Transaction completion/failure
   - Refund/void operations
   - Amount changes

3. **Data Access Events**
   - Customer data access
   - Payment history queries
   - Report generation

4. **System Events**
   - Configuration changes
   - Service restarts
   - Error conditions

#### **Compliance Retention Policy**

```typescript
@Injectable()
export class RetentionService {
  private retentionPolicies = {
    'payment_events': { years: 7 }, // Financial regulations
    'audit_logs': { years: 3 }, // Security compliance
    'webhook_events': { months: 12 }, // Technical debugging
    'health_checks': { days: 30 } // Operational monitoring
  };
  
  @Cron('0 2 * * *') // Daily at 2 AM
  async enforceRetentionPolicies(): Promise<void> {
    for (const [table, policy] of Object.entries(this.retentionPolicies)) {
      await this.archiveOldData(table, policy);
    }
  }
}
```

### 5. Data Privacy & GDPR Compliance

#### **Right to Deletion Implementation**

```typescript
@Injectable()
export class PrivacyService {
  async deleteCustomerData(customerId: string): Promise<void> {
    // Anonymize rather than delete for audit trail
    await this.database.transaction(async (tx) => {
      // Anonymize personal data
      await tx.update('transactions', 
        { customer_id: customerId },
        { 
          customer_email: '[ANONYMIZED]',
          customer_first_name: '[ANONYMIZED]',
          customer_last_name: '[ANONYMIZED]',
          billing_address: null
        }
      );
      
      // Log the deletion
      await this.auditService.logEvent({
        type: 'GDPR_DELETION',
        resourceType: 'customer',
        resourceId: customerId,
        action: 'ANONYMIZE'
      });
    });
  }
}
```

### 6. Business Continuity & Disaster Recovery

#### **Current Backup Strategy**

```bash
#!/bin/bash
# Automated backup script
DATE=$(date +%Y%m%d_%H%M%S)

# Database backup
docker-compose exec postgres pg_dump -U payment_user payment_db > backups/db_$DATE.sql

# Application logs backup
tar -czf backups/logs_$DATE.tar.gz logs/

# Configuration backup
tar -czf backups/config_$DATE.tar.gz docker/ .env

# Upload to cloud storage (AWS S3)
aws s3 sync backups/ s3://payment-api-backups/
```

#### **Recovery Procedures**

1. **Database Recovery**
   ```bash
   # Restore from backup
   cat backups/db_20231201_020000.sql | docker-compose exec -T postgres psql -U payment_user payment_db
   ```

2. **Application Recovery**
   ```bash
   # Redeploy with backed up configuration
   docker-compose down
   docker-compose up -d
   ```

3. **Data Integrity Verification**
   ```sql
   -- Verify transaction consistency
   SELECT 
     COUNT(*) as total_transactions,
     SUM(CASE WHEN status = 'approved' THEN amount ELSE 0 END) as total_approved
   FROM transactions 
   WHERE created_at >= '2023-12-01';
   ```

---

This architecture documentation provides a comprehensive overview of the payment API system, covering all operational aspects from API design to compliance considerations. The system is designed to be secure, scalable, and maintainable while meeting industry standards for payment processing.