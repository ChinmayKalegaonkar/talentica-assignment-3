# Distributed Tracing Implementation Guide

## Overview

This document outlines the comprehensive distributed tracing implementation for the Authorize.Net payment system, including correlation IDs, structured logging, and Prometheus metrics collection.

## Architecture Overview

```
┌─────────────────┐    ┌──────────────────┐    ┌─────────────────┐
│   HTTP Request  │───▶│ Correlation ID   │───▶│ Logging         │
│   (Incoming)    │    │ Middleware       │    │ Interceptor     │
└─────────────────┘    └──────────────────┘    └─────────────────┘
                                                          │
┌─────────────────┐    ┌──────────────────┐    ┌─────────────────┐
│   Metrics       │◄───│ Payment Service  │◄───│ Business Logic  │
│   Collection    │    │ (with tracing)   │    │ Processing      │
└─────────────────┘    └──────────────────┘    └─────────────────┘
                                                          │
┌─────────────────┐    ┌──────────────────┐    ┌─────────────────┐
│   Structured    │◄───│ Webhook Handler  │◄───│ Event           │
│   Logs          │    │ (with tracing)   │    │ Processing      │
└─────────────────┘    └──────────────────┘    └─────────────────┘
```

## Components Implemented

### 1. Correlation ID Middleware

**File**: `src/common/middleware/correlation-id.middleware.ts`

**Purpose**: Generates or propagates correlation IDs across the request lifecycle.

**Features**:
- Generates UUID v4 correlation ID for new requests
- Propagates existing correlation IDs from upstream services
- Adds correlation ID to response headers
- Stores correlation ID in environment variable for service access

**Usage**:
```typescript
// Automatic - applied to all routes via app.module.ts
// Headers: x-correlation-id: 550e8400-e29b-41d4-a716-446655440000
```

### 2. Structured Logging Service

**File**: `src/common/services/logger.service.ts`

**Features**:
- Winston-based structured logging
- Multiple transport strategies (console, file, daily rotate)
- Correlation ID integration
- Payment-specific log files
- Error and performance tracking
- Business metrics logging

**Log Formats**:
```json
{
  "timestamp": "2025-01-07 15:30:45.123",
  "level": "INFO",
  "message": "Payment initiated",
  "correlationId": "550e8400-e29b-41d4-a716-446655440000",
  "event": "payment_initiated",
  "type": "purchase",
  "amount": 10.50,
  "cardType": "visa",
  "service": "payment-api",
  "version": "1.0.0",
  "environment": "development"
}
```

**Log Files**:
- `logs/application-YYYY-MM-DD.log` - All application logs
- `logs/error-YYYY-MM-DD.log` - Error logs only
- `logs/payments-YYYY-MM-DD.log` - Payment-specific logs
- `logs/exceptions-YYYY-MM-DD.log` - Uncaught exceptions
- `logs/rejections-YYYY-MM-DD.log` - Unhandled promise rejections

### 3. HTTP Request Logging Interceptor

**File**: `src/common/interceptors/logging.interceptor.ts`

**Features**:
- Automatic HTTP request/response logging
- Duration tracking
- Request/response size metrics
- Error response logging
- Correlation ID propagation

**Log Events**:
- `http_request_start` - Request initiation
- `http_request_success` - Successful response
- `http_request_error` - Error response

### 4. Metrics Collection Service

**File**: `src/common/services/metrics.service.ts`

**Features**:
- Prometheus-compatible metrics
- HTTP request metrics
- Payment transaction metrics
- Webhook processing metrics
- Business metrics (subscriptions, refunds)
- System metrics (memory, CPU)

**Metrics Categories**:

#### HTTP Metrics
- `payment_api_http_request_duration_seconds` - Request duration histogram
- `payment_api_http_requests_total` - Total request counter
- `payment_api_http_request_size_bytes` - Request size histogram
- `payment_api_http_response_size_bytes` - Response size histogram

#### Payment Metrics
- `payment_api_payment_transactions_total` - Transaction counter
- `payment_api_payment_transaction_duration_seconds` - Transaction duration
- `payment_api_payment_transaction_amount_usd` - Transaction amounts
- `payment_api_payment_errors_total` - Error counter

#### Webhook Metrics
- `payment_api_webhook_requests_total` - Webhook request counter
- `payment_api_webhook_processing_duration_seconds` - Processing duration
- `payment_api_webhook_errors_total` - Webhook error counter

#### Business Metrics
- `payment_api_subscriptions_total` - Subscription counter
- `payment_api_refunds_total` - Refund counter
- `payment_api_refund_amount_usd` - Refund amounts

#### System Metrics
- `payment_api_active_connections` - Active connection gauge
- `payment_api_memory_usage_bytes` - Memory usage by type
- `payment_api_cpu_usage_percent` - CPU usage percentage

### 5. Monitoring Endpoints

**File**: `src/monitoring/monitoring.controller.ts`

#### Available Endpoints:

**GET /metrics**
- Returns Prometheus-formatted metrics
- Content-Type: `text/plain; version=0.0.4; charset=utf-8`

**GET /metrics/json**
- Returns metrics in JSON format
- Includes timestamp and structured metrics

**GET /health**
- Basic health check with system information
- Memory usage, uptime, CPU usage
- Dependency status

**GET /health/readiness**
- Readiness probe for Kubernetes
- Checks Authorize.Net configuration
- Memory and CPU health checks

**GET /health/liveness**
- Liveness probe for Kubernetes
- Simple alive status with PID and uptime

## Payment Service Tracing

### Transaction Flow Tracing

Each payment transaction is fully traced with:

**Initiation**:
```typescript
this.logger.logPaymentEvent('initiated', {
  type: 'purchase',
  amount: purchaseDto.amount,
  cardType: 'visa',
  email: 'customer@example.com',
});
```

**Success**:
```typescript
this.logger.logPaymentEvent('success', {
  type: 'purchase',
  amount: 10.50,
  cardType: 'visa',
  transactionId: '80044331272',
  authCode: 'ABC123',
  duration: 1500,
});
```

**Error**:
```typescript
this.logger.logPaymentEvent('failed', {
  type: 'purchase',
  amount: 10.50,
  cardType: 'visa',
  error: 'Transaction declined',
  errorCode: '27',
  duration: 800,
});
```

### Metrics Recording

Payment transactions automatically record:
- Transaction counts by type, status, and card type
- Transaction durations and amounts
- Error rates and types

```typescript
this.metrics.recordPaymentTransaction('purchase', 'success', 'visa', 10.50, 1500);
this.metrics.recordPaymentError('purchase', '27', 'declined');
```

## Webhook Tracing

### Event Flow Tracing

**Webhook Receipt**:
```typescript
this.logger.logWebhookEvent('received', {
  eventType: 'net.payment.authcapture.succeeded',
  notificationId: 'test-notification-123',
  webhookId: 'webhook-123',
  transactionId: 'test-transaction-456',
});
```

**Processing Success**:
```typescript
this.logger.logWebhookEvent('processed', {
  eventType: 'net.payment.authcapture.succeeded',
  notificationId: 'test-notification-123',
  duration: 250,
  status: 'success',
});
```

**Processing Error**:
```typescript
this.logger.logWebhookEvent('error', {
  eventType: 'net.payment.authcapture.succeeded',
  notificationId: 'test-notification-123',
  error: 'Processing failed',
  stack: 'Error stack trace...',
  duration: 100,
});
```

## Correlation ID Usage

### Request Flow Example

1. **Incoming Request**:
   - Header: `x-correlation-id: 550e8400-e29b-41d4-a716-446655440000`
   - Or auto-generated if not present

2. **Payment Processing**:
   ```json
   {
     "correlationId": "550e8400-e29b-41d4-a716-446655440000",
     "event": "payment_initiated",
     "type": "purchase",
     "amount": 10.50
   }
   ```

3. **Authorize.Net Communication**:
   ```json
   {
     "correlationId": "550e8400-e29b-41d4-a716-446655440000",
     "event": "external_api_call",
     "provider": "authorizenet",
     "operation": "createTransaction"
   }
   ```

4. **Response**:
   - Header: `x-correlation-id: 550e8400-e29b-41d4-a716-446655440000`
   ```json
   {
     "correlationId": "550e8400-e29b-41d4-a716-446655440000",
     "event": "payment_success",
     "transactionId": "80044331272"
   }
   ```

## Log Analysis Examples

### Finding All Events for a Transaction

```bash
# Search logs by correlation ID
grep "550e8400-e29b-41d4-a716-446655440000" logs/application-*.log

# Search payment-specific logs
grep "550e8400-e29b-41d4-a716-446655440000" logs/payments-*.log
```

### Performance Analysis

```bash
# Find slow transactions (>5 seconds)
grep -E '"duration":[5-9][0-9]{3}' logs/payments-*.log

# Find payment errors
grep '"event":"payment_failed"' logs/payments-*.log
```

### Business Intelligence

```bash
# Daily transaction volume
grep '"event":"payment_success"' logs/payments-$(date +%Y-%m-%d).log | wc -l

# Revenue calculation
grep '"event":"payment_success"' logs/payments-*.log | jq -r '.amount' | awk '{sum+=$1} END {print sum}'
```

## Monitoring and Alerting

### Prometheus Queries

**Error Rate**:
```promql
rate(payment_api_payment_errors_total[5m]) / rate(payment_api_payment_transactions_total[5m])
```

**Average Transaction Duration**:
```promql
rate(payment_api_payment_transaction_duration_seconds_sum[5m]) / rate(payment_api_payment_transaction_duration_seconds_count[5m])
```

**Webhook Processing Failures**:
```promql
increase(payment_api_webhook_errors_total[1h])
```

### Grafana Dashboard Metrics

1. **HTTP Performance**
   - Request rate (req/sec)
   - Response time percentiles (p50, p95, p99)
   - Error rate percentage

2. **Payment Metrics**
   - Transaction success rate
   - Average transaction amount
   - Payment method distribution
   - Error breakdown by type

3. **System Health**
   - Memory usage trend
   - CPU utilization
   - Active connections

4. **Business KPIs**
   - Revenue per hour/day
   - Subscription growth rate
   - Refund rate

## Configuration

### Environment Variables

```env
# Logging Configuration
LOG_LEVEL=info
NODE_ENV=production

# Authorize.Net Configuration
AUTHORIZENET_API_LOGIN_ID=your_api_login_id
AUTHORIZENET_TRANSACTION_KEY=your_transaction_key
AUTHORIZENET_ENVIRONMENT=sandbox

# Webhook Configuration
WEBHOOK_SECRET=your_webhook_secret
```

### Log Rotation Configuration

Winston Daily Rotate File settings:
- **Application Logs**: 20MB max, 14 days retention
- **Error Logs**: 20MB max, 30 days retention  
- **Payment Logs**: 20MB max, 90 days retention
- **Exception Logs**: 20MB max, 30 days retention

## Testing Tracing

### Manual Testing

1. **Start Application**:
   ```bash
   npm run start:dev
   ```

2. **Make Payment Request** with correlation ID:
   ```bash
   curl -X POST http://localhost:3000/api/payments/purchase \
     -H "Content-Type: application/json" \
     -H "x-correlation-id: test-12345" \
     -d '{"cardNumber":"4111111111111111","expirationDate":"12/25","cvv":"123","amount":10.50,"description":"Test","email":"test@example.com"}'
   ```

3. **Check Logs**:
   ```bash
   tail -f logs/application-$(date +%Y-%m-%d).log | grep "test-12345"
   ```

4. **View Metrics**:
   ```bash
   curl http://localhost:3000/metrics
   ```

### Automated Testing

Create integration tests that verify:
- Correlation ID propagation
- Log entry creation
- Metrics collection
- Health check responses

## Production Deployment

### Log Management

1. **Centralized Logging**:
   - Forward logs to ELK stack or similar
   - Use structured JSON format for parsing
   - Set up log shipping agents

2. **Log Storage**:
   - Configure appropriate retention policies
   - Set up log archival for compliance
   - Implement log compression

3. **Log Analysis**:
   - Set up automated log analysis
   - Create alerts for error patterns
   - Implement log-based dashboards

### Monitoring Setup

1. **Prometheus Configuration**:
   ```yaml
   scrape_configs:
     - job_name: 'payment-api'
       static_configs:
         - targets: ['payment-api:3000']
       metrics_path: '/metrics'
       scrape_interval: 15s
   ```

2. **Grafana Dashboards**:
   - Import payment API dashboard
   - Configure alerts for key metrics
   - Set up notification channels

3. **Health Check Integration**:
   - Configure Kubernetes probes
   - Set up load balancer health checks
   - Implement circuit breakers

## Security Considerations

### Log Sanitization

- **Never log sensitive data**: Card numbers, CVV, passwords
- **Mask PII**: Email addresses, names (optional)
- **Sanitize SQL queries**: Prevent injection in logs
- **Limit correlation ID entropy**: Use UUID format only

### Metrics Privacy

- **Aggregate data only**: No individual transaction details
- **Rate limiting**: Prevent metrics endpoint abuse
- **Access control**: Restrict metrics endpoint access
- **Data retention**: Implement metrics retention policies

### Correlation ID Security

- **Format validation**: Ensure UUID format
- **Length limits**: Prevent DoS via large IDs
- **Sanitization**: Remove special characters
- **Propagation limits**: Don't forward untrusted IDs

## Best Practices

### Logging Best Practices

1. **Consistent Structure**: Use consistent log message formats
2. **Appropriate Levels**: Use correct log levels (DEBUG, INFO, WARN, ERROR)
3. **Context Information**: Include relevant context in all log entries
4. **Performance Impact**: Consider logging performance in high-traffic scenarios
5. **Sensitive Data**: Never log sensitive information

### Metrics Best Practices

1. **Label Cardinality**: Keep label combinations reasonable
2. **Metric Naming**: Use descriptive, consistent metric names
3. **Histogram Buckets**: Choose appropriate bucket sizes
4. **Collection Frequency**: Balance detail vs. performance
5. **Storage Efficiency**: Consider metrics storage costs

### Tracing Best Practices

1. **Correlation ID Format**: Use standard UUID format
2. **Propagation**: Ensure correlation IDs flow through all services
3. **Timeout Handling**: Include timeouts in trace information
4. **Error Context**: Provide sufficient context for debugging
5. **Performance Monitoring**: Track trace collection overhead

This implementation provides comprehensive distributed tracing capabilities for monitoring, debugging, and analyzing the payment system's behavior in production environments.