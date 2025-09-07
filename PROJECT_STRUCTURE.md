# Project Structure Documentation

## Overview

This document explains the structure and organization of the Payment API project, detailing the purpose of each folder, file, and key module. The project follows NestJS architectural patterns with a modular, scalable design supporting production-grade payment processing with comprehensive observability.

## Project Tree Structure

```
talentica-assignment-3/
├── 📚 Documentation Files
├── 🐳 Docker Configuration
├── 📦 Source Code (src/)
├── 🧪 Tests
├── ⚙️ Configuration Files
└── 📝 Development Files
```

---

## 📁 Root Directory

### Documentation Files

| File | Purpose |
|------|---------|
| `README.md` | Project overview, quick start guide, and comprehensive usage documentation |
| `API_SPECIFICATION.md` | Complete API documentation with endpoints, schemas, and examples |
| `ARCHITECTURE.md` | System architecture, design decisions, database schema, and compliance |
| `AUTHORIZE_NET_IMPLEMENTATION.md` | Detailed payment implementation guide for all 7 payment flows |
| `DISTRIBUTED_TRACING_IMPLEMENTATION.md` | Observability implementation with correlation IDs and metrics |
| `DOCKER_DEPLOYMENT_GUIDE.md` | Complete Docker deployment guide with production setup |
| `TESTING_STRATEGY.md` | Testing approach, guidelines, and comprehensive test coverage |
| `CHAT_HISTORY.md` | Complete implementation session history and technical decisions |
| `IMPLEMENTATION_COMPLETE.md` | Implementation summary and status report |
| `OBSERVABLITY.md` | Observability stack configuration and monitoring setup |
| `TEST_REPORT.md` | Test results and coverage reports |

### Configuration Files

| File | Purpose |
|------|---------|
| `package.json` | NPM package configuration, dependencies, and scripts |
| `package-lock.json` | Locked dependency versions for reproducible builds |
| `tsconfig.json` | TypeScript compiler configuration |
| `tsconfig.build.json` | Production build TypeScript configuration |
| `nest-cli.json` | NestJS CLI configuration and project settings |
| `eslint.config.mjs` | ESLint configuration for code quality and standards |
| `.prettierrc` | Prettier configuration for code formatting |
| `.env` | Environment variables for local development |
| `.env.docker` | Docker environment template |
| `.dockerignore` | Files to exclude from Docker build context |

### Development Files

| File | Purpose |
|------|---------|
| `test-payments.http` | HTTP client file for manual API testing |

---

## 🐳 Docker Configuration

### Root Docker Files

| File | Purpose |
|------|---------|
| `Dockerfile` | Multi-stage Docker build configuration with security hardening |
| `docker-compose.yml` | Production environment orchestration with full observability stack |
| `docker-compose.dev.yml` | Development environment with hot reload and debugging |

### `docker/` Directory Structure

```
docker/
├── filebeat/
│   └── filebeat.yml              # Log shipping configuration
├── grafana/
│   ├── dashboards/               # Custom dashboard definitions
│   └── provisioning/
│       ├── dashboards/
│       │   └── dashboard.yml     # Dashboard provisioning config
│       └── datasources/
│           └── prometheus.yml    # Prometheus datasource config
├── nginx/
│   └── nginx.conf                # Reverse proxy and load balancer config
├── postgres/
│   └── init.sql                  # Database initialization script
├── prometheus/
│   └── prometheus.yml            # Metrics collection configuration
└── scripts/
    ├── clean.sh                  # Environment cleanup script
    ├── start.sh                  # Environment startup script
    └── stop.sh                   # Environment shutdown script
```

#### Docker Component Purposes

- **filebeat/**: ELK stack log shipping and processing
- **grafana/**: Metrics visualization and dashboard configuration  
- **nginx/**: Reverse proxy with rate limiting and SSL termination
- **postgres/**: Database initialization with payment tables
- **prometheus/**: Metrics collection and monitoring configuration
- **scripts/**: Automated deployment and management scripts

---

## 📦 Source Code Structure (`src/`)

### Application Entry Point

| File | Purpose |
|------|---------|
| `main.ts` | Application bootstrap with middleware setup and server configuration |
| `app.module.ts` | Root application module with global configuration and imports |
| `app.controller.ts` | Root controller with basic health endpoints |
| `app.service.ts` | Root application service |
| `app.controller.spec.ts` | Root controller unit tests |

### Module Organization

The application follows NestJS modular architecture with clear separation of concerns:

```
src/
├── common/                       # Shared utilities and services
├── payments/                     # Core payment processing
├── webhooks/                     # Webhook event handling
└── monitoring/                   # Health checks and metrics
```

---

## 🛠️ Common Module (`src/common/`)

Shared utilities, services, and infrastructure components used across the application.

### `common/config/`
| File | Purpose |
|------|---------|
| `authorizenet.config.ts` | Authorize.Net SDK configuration and environment setup |

### `common/decorators/`
| File | Purpose |
|------|---------|
| `retry.decorator.ts` | Retry mechanism with exponential backoff for resilient operations |
| `retry.decorator.spec.ts` | Unit tests for retry decorator |

**Retry Decorator Features:**
- Configurable retry attempts and delay
- Exponential backoff with jitter
- Error classification (retryable vs non-retryable)
- Metrics integration for retry events

### `common/interceptors/`
| File | Purpose |
|------|---------|
| `logging.interceptor.ts` | Request/response logging with correlation ID integration |

**Logging Interceptor Features:**
- Automatic request/response logging
- Performance timing measurement
- Error logging with stack traces
- Correlation ID propagation

### `common/middleware/`
| File | Purpose |
|------|---------|
| `correlation-id.middleware.ts` | UUID correlation ID generation and propagation |

**Correlation ID Middleware:**
- Generates UUID v4 for each request
- Propagates correlation IDs across service boundaries
- Sets correlation ID headers for downstream services
- Integrates with logging and tracing systems

### `common/services/`
| File | Purpose |
|------|---------|
| `logger.service.ts` | Structured logging service with Winston integration |
| `metrics.service.ts` | Prometheus metrics collection and management |

**Logger Service Features:**
- Structured JSON logging
- Multiple transport layers (console, file, daily rotation)
- Payment-specific logging methods
- Correlation ID integration
- Different log levels and retention policies

**Metrics Service Features:**
- Prometheus metrics collection
- HTTP request metrics
- Payment transaction metrics
- Webhook processing metrics
- Business KPI tracking
- System health metrics

### `common/utils/`
| File | Purpose |
|------|---------|
| `idempotency.util.ts` | Idempotency key management and duplicate detection |
| `idempotency.util.spec.ts` | Unit tests for idempotency utility |

**Idempotency Utility:**
- SHA-256 hash generation from request data
- TTL-based caching with Redis integration
- Duplicate request detection
- Configurable cache expiration

---

## 💳 Payments Module (`src/payments/`)

Core payment processing module implementing all Authorize.Net payment flows.

### `payments/dto/`
Data Transfer Objects with comprehensive validation:

| File | Purpose |
|------|---------|
| `authorize.dto.ts` | Authorization request validation schema |
| `capture.dto.ts` | Payment capture request validation |
| `purchase.dto.ts` | Direct purchase transaction validation |
| `refund.dto.ts` | Refund request validation schema |
| `subscription.dto.ts` | Subscription management validation |

**DTO Features:**
- Class-validator decorations for input validation
- Custom validation rules for payment data
- Sanitization and transformation
- Error message localization support

### `payments/interfaces/`
TypeScript interfaces for type safety:

| File | Purpose |
|------|---------|
| `payment.interface.ts` | Payment response and request type definitions |
| `webhook.interface.ts` | Webhook event payload type definitions |

### `payments/` Core Files

| File | Purpose |
|------|---------|
| `payments.module.ts` | Payment module configuration and dependency injection |
| `payments.service.ts` | Core payment processing business logic |
| `payments.service.spec.ts` | Comprehensive unit tests for payment service |

**Payment Service Features:**
- All 7 Authorize.Net payment flows
- Distributed tracing integration
- Comprehensive error handling
- Metrics collection
- Idempotency support
- Retry mechanisms

---

## 🔗 Webhooks Module (`src/webhooks/`)

Webhook event processing for real-time payment notifications.

| File | Purpose |
|------|---------|
| `webhooks.module.ts` | Webhook module configuration |
| `webhooks.controller.ts` | Webhook endpoint controller |
| `webhooks.service.ts` | Webhook processing business logic |
| `webhooks.service.spec.ts` | Unit tests for webhook service |

**Webhook Service Features:**
- HMAC signature verification
- Event payload validation
- Asynchronous event processing
- Correlation ID tracking
- Error handling and retry logic
- Event logging and metrics

---

## 📊 Monitoring Module (`src/monitoring/`)

Health checks, metrics, and observability endpoints.

| File | Purpose |
|------|---------|
| `monitoring.module.ts` | Monitoring module configuration |
| `monitoring.controller.ts` | Health check and metrics endpoints |

**Monitoring Features:**
- Health check endpoint (`/health`)
- Readiness probe (`/health/readiness`)
- Liveness probe (`/health/liveness`)
- Prometheus metrics endpoint (`/metrics`)
- System status monitoring

---

## 🧪 Test Structure (`test/`)

Comprehensive testing setup following NestJS testing patterns.

| File | Purpose |
|------|---------|
| `app.e2e-spec.ts` | End-to-end integration tests |
| `jest-e2e.json` | Jest configuration for e2e tests |

### Test File Organization

Tests are co-located with source files using the `.spec.ts` naming convention:
- Unit tests: `*.spec.ts` files next to source files
- Integration tests: `test/` directory
- Test utilities: Shared mocking and helper functions

---

## 📝 Generated Files and Directories

### `dist/` Directory
Compiled TypeScript output (excluded from version control):
- Contains compiled JavaScript files
- Source maps for debugging
- Type definition files
- Production-ready application code

### `logs/` Directory
Runtime log files with rotation:
- `application.log` - General application logs
- `error.log` - Error-specific logs  
- `payment.log` - Payment transaction logs
- Daily rotation with configurable retention

### `node_modules/` Directory
NPM dependencies (excluded from version control):
- Third-party packages and dependencies
- Development and production dependencies
- TypeScript type definitions

---

## 🔧 Key Design Patterns and Principles

### 1. **Modular Architecture**
- Clear separation of concerns
- Feature-based module organization
- Dependency injection throughout
- Testable and maintainable codebase

### 2. **Layered Architecture**
```
Controllers (HTTP Layer)
    ↓
Services (Business Logic)
    ↓
Utilities/Config (Infrastructure)
    ↓
External APIs (Authorize.Net)
```

### 3. **Cross-Cutting Concerns**
- **Logging**: Centralized through LoggerService
- **Metrics**: Prometheus integration via MetricsService
- **Tracing**: Correlation ID middleware
- **Security**: Input validation and sanitization
- **Error Handling**: Global exception filters

### 4. **Configuration Management**
- Environment-based configuration
- Type-safe configuration objects
- Validation of required environment variables
- Separate development/production configs

---

## 📋 Development Workflow

### 1. **Local Development**
```bash
npm run start:dev          # Hot reload development
npm run test              # Unit tests
npm run test:watch        # Watch mode testing
npm run test:cov          # Coverage reports
```

### 2. **Docker Development**
```bash
./docker/scripts/start.sh dev    # Full stack development
docker-compose logs -f           # View logs
./docker/scripts/stop.sh dev     # Stop environment
```

### 3. **Production Deployment**
```bash
./docker/scripts/start.sh prod   # Production stack
docker-compose ps                # Check status
./docker/scripts/clean.sh        # Clean environment
```

---

## 🛡️ Security Considerations

### File Security
- Sensitive configuration in environment variables
- No hardcoded secrets in source code
- Docker secrets for production deployment
- Proper file permissions in containers

### Code Security
- Input validation on all endpoints
- SQL injection prevention
- XSS protection
- Rate limiting implementation
- CORS configuration
- Helmet.js security headers

---

## 📈 Scalability Features

### Application Level
- Stateless service design
- Connection pooling
- Caching strategies
- Async processing where appropriate

### Infrastructure Level
- Containerized deployment
- Horizontal scaling support
- Load balancing via Nginx
- Database optimization
- Monitoring and alerting

---

## 🔗 Integration Points

### External Services
- **Authorize.Net**: Payment gateway integration
- **PostgreSQL**: Primary data storage
- **Redis**: Caching and session storage
- **Prometheus**: Metrics collection
- **Elasticsearch**: Log aggregation

### Internal Services
- **Correlation ID**: Request tracing across services
- **Event-driven**: Webhook and payment event processing
- **Metrics**: Business and technical KPI tracking
- **Audit Logging**: Comprehensive activity tracking

---

This project structure represents a production-ready, enterprise-grade payment processing system with comprehensive observability, security, and scalability features. Each component has been carefully designed to support maintainability, testability, and operational excellence.