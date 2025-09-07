# Payment API with Authorize.Net Integration

A comprehensive, production-ready payment processing API built with NestJS and Authorize.Net, featuring distributed tracing, full observability stack, and Docker containerization.

## 🚀 Features

### Payment Processing
- **Complete Authorize.Net Integration** - All 7 payment flows supported
- **Purchase Transactions** - Direct payment processing
- **Authorize & Capture** - Two-step payment authorization
- **Refunds & Voids** - Transaction reversal capabilities
- **Subscription Management** - Recurring billing support
- **Idempotency Protection** - Prevents duplicate transactions
- **Webhook Integration** - Real-time payment event handling

### Observability & Monitoring
- **Distributed Tracing** - UUID correlation IDs across all services
- **Structured Logging** - Winston with JSON formatting and daily rotation
- **Prometheus Metrics** - Comprehensive metrics collection
- **Health Checks** - Readiness and liveness endpoints
- **ELK Stack Integration** - Centralized log analysis
- **Grafana Dashboards** - Real-time metrics visualization

### Infrastructure
- **Docker Containerization** - Multi-stage builds with security hardening
- **Full Production Stack** - Nginx, PostgreSQL, Redis, monitoring tools
- **Development Environment** - Hot reload with debugging support
- **Automated Deployment** - Scripts for easy environment management
- **Security Hardening** - Non-root containers, secrets management

## 📋 Quick Start

### Prerequisites

- Docker & Docker Compose
- Node.js 18+ (for local development)
- Authorize.Net sandbox account

### 1. Clone & Setup

```bash
git clone <repository-url>
cd payment-api
cp .env.docker .env
```

### 2. Configure Environment

Edit `.env` with your Authorize.Net credentials:

```env
AUTHORIZENET_API_LOGIN_ID=your_sandbox_login_id
AUTHORIZENET_TRANSACTION_KEY=your_sandbox_transaction_key
AUTHORIZENET_ENVIRONMENT=sandbox
WEBHOOK_SECRET=your_webhook_secret
```

### 3. Start Services

**Development Environment:**
```bash
./docker/scripts/start.sh dev
```

**Production Environment:**
```bash
./docker/scripts/start.sh prod
```

### 4. Verify Installation

```bash
curl http://localhost:3000/health
```

## 🏗️ Architecture

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│     Nginx       │───▶│   Payment API   │───▶│   Authorize.Net │
│ (Load Balancer) │    │   (NestJS)      │    │   (External)    │
└─────────────────┘    └─────────────────┘    └─────────────────┘
         │                       │
         ▼                       ▼
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   PostgreSQL    │    │     Redis       │    │   Prometheus    │
│   (Database)    │    │    (Cache)      │    │   (Metrics)     │
└─────────────────┘    └─────────────────┘    └─────────────────┘
         │                                              │
         ▼                                              ▼
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│ Elasticsearch   │    │    Filebeat     │    │    Grafana      │
│  (Log Store)    │    │ (Log Shipper)   │    │ (Visualization) │
└─────────────────┘    └─────────────────┘    └─────────────────┘
         │
         ▼
┌─────────────────┐
│     Kibana      │
│ (Log Analysis)  │
└─────────────────┘
```

## 🔌 API Endpoints

### Payment Operations
- `POST /payments/purchase` - Process direct payment
- `POST /payments/authorize` - Authorize payment
- `POST /payments/capture/{transactionId}` - Capture authorized payment
- `POST /payments/refund/{transactionId}` - Refund transaction
- `POST /payments/void/{transactionId}` - Void transaction

### Subscription Management
- `POST /subscriptions` - Create subscription
- `GET /subscriptions/{subscriptionId}` - Get subscription details
- `PUT /subscriptions/{subscriptionId}` - Update subscription
- `DELETE /subscriptions/{subscriptionId}` - Cancel subscription

### Webhooks
- `POST /webhooks/authorize-net` - Authorize.Net webhook endpoint

### Monitoring
- `GET /health` - Application health check
- `GET /health/readiness` - Readiness probe
- `GET /health/liveness` - Liveness probe
- `GET /metrics` - Prometheus metrics

## 🛠️ Development

### Local Development Setup

```bash
# Install dependencies
npm install

# Start development server
npm run start:dev

# Run tests
npm run test
npm run test:e2e

# Build application
npm run build
```

### Docker Development

```bash
# Start development environment with hot reload
./docker/scripts/start.sh dev

# View logs
docker-compose -f docker-compose.dev.yml logs -f payment-api-dev

# Stop development environment
./docker/scripts/stop.sh dev
```

### Testing

```bash
# Run all tests
npm run test

# Run tests with coverage
npm run test:cov

# Run e2e tests
npm run test:e2e

# Run specific test file
npm run test -- --testPathPattern=payments.service.spec.ts
```

## 📊 Monitoring & Observability

### Service URLs (Production)

- **Payment API**: http://localhost:3000
- **API Documentation**: http://localhost:3000/api
- **Grafana Dashboards**: http://localhost:3001 (admin/admin123)
- **Prometheus Metrics**: http://localhost:9090
- **Kibana Logs**: http://localhost:5601
- **Elasticsearch**: http://localhost:9200

### Key Metrics

```promql
# Error rate
rate(payment_api_payment_errors_total[5m]) / rate(payment_api_payment_transactions_total[5m])

# Average response time
rate(payment_api_http_request_duration_seconds_sum[5m]) / rate(payment_api_http_request_duration_seconds_count[5m])

# Transaction throughput
rate(payment_api_payment_transactions_total[5m])
```

### Log Analysis

Access structured logs in Kibana with fields:
- `correlationId` - Request tracing
- `event` - Payment events (initiated, completed, failed)
- `transactionId` - Payment transaction ID
- `amount` - Transaction amount
- `cardType` - Card type used

## 🔧 Configuration

### Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `NODE_ENV` | Environment mode | `production` |
| `LOG_LEVEL` | Logging level | `info` |
| `AUTHORIZENET_API_LOGIN_ID` | Authorize.Net API Login ID | - |
| `AUTHORIZENET_TRANSACTION_KEY` | Authorize.Net Transaction Key | - |
| `AUTHORIZENET_ENVIRONMENT` | Authorize.Net Environment | `sandbox` |
| `DATABASE_URL` | PostgreSQL connection string | - |
| `REDIS_URL` | Redis connection string | - |
| `WEBHOOK_SECRET` | Webhook signature secret | - |

### Rate Limiting

- API endpoints: 100 requests/minute
- Webhook endpoints: 1000 requests/minute
- Configurable via Nginx and application-level limits

## 🚀 Deployment

### Production Deployment

```bash
# Start production stack
./docker/scripts/start.sh prod

# Scale services
docker-compose up -d --scale payment-api=3

# Update application
git pull origin main
docker-compose up -d --build payment-api
```

### Security Considerations

- Use strong passwords and secrets in production
- Enable SSL/TLS (uncomment HTTPS server block in nginx.conf)
- Restrict metrics endpoint access
- Use Docker secrets for sensitive data
- Regular security updates for base images

### Backup & Recovery

```bash
# Database backup
docker-compose exec postgres pg_dump -U payment_user payment_db > backup.sql

# Restore database
cat backup.sql | docker-compose exec -T postgres psql -U payment_user payment_db

# Volume backup
docker run --rm -v payment_postgres-data:/data -v $(pwd):/backup ubuntu \
  tar czf /backup/postgres_backup.tar.gz /data
```

## 📈 Performance

### Optimization Features

- Connection pooling for database
- Redis caching for session data
- Nginx gzip compression
- Docker multi-stage builds
- Prometheus metrics for monitoring
- Structured logging with log rotation

### Scaling

- Horizontal scaling with load balancer
- Database read replicas support ready
- Redis clustering support ready
- Kubernetes deployment ready

## 🧪 Testing Strategy

- **Unit Tests**: Service layer with comprehensive mocking
- **Integration Tests**: API endpoints with test database
- **E2E Tests**: Complete payment flows
- **Load Testing**: Performance benchmarking
- **Security Testing**: Vulnerability scanning

## 📚 Documentation

- `AUTHORIZE_NET_IMPLEMENTATION.md` - Payment implementation guide
- `API_SPECIFICATION.md` - Complete API documentation
- `TESTING_STRATEGY.md` - Testing approach and guidelines
- `DOCKER_DEPLOYMENT_GUIDE.md` - Comprehensive deployment guide
- `CHAT_HISTORY.md` - Implementation session history

## 🤝 Contributing

1. Fork the repository
2. Create feature branch (`git checkout -b feature/amazing-feature`)
3. Commit changes (`git commit -m 'Add amazing feature'`)
4. Push to branch (`git push origin feature/amazing-feature`)
5. Open Pull Request

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🆘 Support

### Troubleshooting

**Port Conflicts:**
```bash
netstat -tulpn | grep :3000
# Change ports in docker-compose.yml if needed
```

**Memory Issues:**
```bash
docker stats
export NODE_OPTIONS="--max-old-space-size=512"
```

**Database Connection:**
```bash
docker-compose logs postgres
docker-compose exec postgres psql -U payment_user payment_db
```

### Common Commands

```bash
# View all container status
docker-compose ps

# Clean environment
./docker/scripts/clean.sh --all

# View resource usage
docker stats

# Execute shell in container
docker-compose exec payment-api sh
```

## 🔗 Links

- [Authorize.Net Developer Documentation](https://developer.authorize.net/)
- [NestJS Documentation](https://nestjs.com/)
- [Docker Documentation](https://docs.docker.com/)
- [Prometheus Documentation](https://prometheus.io/docs/)

---

Built with ❤️ using NestJS, TypeScript, and Docker
