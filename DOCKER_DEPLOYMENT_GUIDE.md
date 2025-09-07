# Docker Deployment Guide

## Overview

This guide provides comprehensive Docker containerization for the Payment API with full observability stack including monitoring, logging, and data persistence.

## Architecture

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│     Nginx       │───▶│   Payment API   │───▶│   Authorize.Net │
│ (Load Balancer) │    │   (Node.js)     │    │   (External)    │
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

## Services Included

### Core Application
- **Payment API**: NestJS application with distributed tracing
- **Nginx**: Reverse proxy with rate limiting and SSL termination
- **PostgreSQL**: Primary database for transactions and audit logs
- **Redis**: Caching and session storage

### Monitoring & Observability
- **Prometheus**: Metrics collection and storage
- **Grafana**: Metrics visualization and dashboards
- **Elasticsearch**: Centralized log storage
- **Kibana**: Log analysis and visualization
- **Filebeat**: Log shipping and processing

## Quick Start

### Prerequisites

1. **Docker & Docker Compose**:
   ```bash
   # Install Docker
   curl -fsSL https://get.docker.com -o get-docker.sh
   sh get-docker.sh
   
   # Install Docker Compose
   sudo curl -L "https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
   sudo chmod +x /usr/local/bin/docker-compose
   ```

2. **Environment Configuration**:
   ```bash
   # Copy environment template
   cp .env.docker .env
   
   # Edit with your Authorize.Net sandbox credentials
   nano .env
   ```

### Development Environment

```bash
# Start development stack
./docker/scripts/start.sh dev

# View logs
docker-compose -f docker-compose.dev.yml logs -f payment-api-dev

# Stop development stack
./docker/scripts/stop.sh dev
```

**Development Services:**
- Payment API: http://localhost:3000 (with hot reload)
- Debug Port: localhost:9229
- PostgreSQL: localhost:5432
- Redis: localhost:6379
- Prometheus: http://localhost:9090

### Production Environment

```bash
# Start production stack
./docker/scripts/start.sh prod

# View logs
docker-compose logs -f payment-api

# Stop production stack
./docker/scripts/stop.sh prod
```

**Production Services:**
- Payment API: http://localhost:3000
- Nginx Proxy: http://localhost:80
- Grafana: http://localhost:3001 (admin/admin123)
- Prometheus: http://localhost:9090
- Kibana: http://localhost:5601
- Elasticsearch: http://localhost:9200

## Configuration

### Environment Variables (.env)

```env
# Application
NODE_ENV=production
LOG_LEVEL=info

# Authorize.Net (Update with your credentials)
AUTHORIZENET_API_LOGIN_ID=your_sandbox_login_id
AUTHORIZENET_TRANSACTION_KEY=your_sandbox_transaction_key
AUTHORIZENET_ENVIRONMENT=sandbox
WEBHOOK_SECRET=your_webhook_secret_key

# Database
DATABASE_URL=postgresql://payment_user:payment_password@postgres:5432/payment_db
POSTGRES_PASSWORD=payment_password_123

# Redis
REDIS_URL=redis://redis:6379
REDIS_PASSWORD=redis_password

# Monitoring
GRAFANA_USER=admin
GRAFANA_PASSWORD=admin123
```

### Service Configuration

#### Nginx Configuration
- Rate limiting: 100 requests/minute for API, 1000/minute for webhooks
- SSL termination ready (uncomment HTTPS server block)
- Security headers enabled
- Gzip compression enabled

#### PostgreSQL Configuration
- Pre-configured with payment tables
- Automatic initialization with `init.sql`
- Optimized indexes for payment queries
- Connection pooling ready

#### Prometheus Configuration
- 15-second scrape interval
- 90-day retention for production
- Auto-discovery of payment API metrics
- Health check monitoring

#### Filebeat Configuration
- Structured log parsing
- JSON log processing
- Docker container log collection
- Elasticsearch output configuration

## Docker Commands

### Build & Start
```bash
# Build and start all services
docker-compose up -d

# Build without cache
docker-compose build --no-cache

# Start specific service
docker-compose up -d payment-api
```

### Monitoring & Debugging
```bash
# View all container status
docker-compose ps

# Follow logs for specific service
docker-compose logs -f payment-api

# Execute command in container
docker-compose exec payment-api sh

# View resource usage
docker stats
```

### Data Management
```bash
# Backup database
docker-compose exec postgres pg_dump -U payment_user payment_db > backup.sql

# Restore database
cat backup.sql | docker-compose exec -T postgres psql -U payment_user payment_db

# View Redis data
docker-compose exec redis redis-cli

# Clean volumes (removes all data)
./docker/scripts/clean.sh --volumes
```

## Health Checks

### Application Health
```bash
# API health check
curl http://localhost:3000/health

# Readiness check
curl http://localhost:3000/health/readiness

# Liveness check
curl http://localhost:3000/health/liveness

# Metrics endpoint
curl http://localhost:3000/metrics
```

### Service Health
```bash
# All services health
docker-compose ps

# Database health
docker-compose exec postgres pg_isready -U payment_user

# Redis health
docker-compose exec redis redis-cli ping

# Elasticsearch health
curl http://localhost:9200/_cluster/health
```

## Monitoring & Observability

### Prometheus Metrics

Access Prometheus at http://localhost:9090

**Key Metrics:**
```promql
# Error rate
rate(payment_api_payment_errors_total[5m]) / rate(payment_api_payment_transactions_total[5m])

# Average response time
rate(payment_api_http_request_duration_seconds_sum[5m]) / rate(payment_api_http_request_duration_seconds_count[5m])

# Throughput
rate(payment_api_payment_transactions_total[5m])
```

### Grafana Dashboards

Access Grafana at http://localhost:3001 (admin/admin123)

**Pre-configured Dashboards:**
- HTTP Performance Dashboard
- Payment Metrics Dashboard
- System Health Dashboard
- Business KPI Dashboard

### Log Analysis

Access Kibana at http://localhost:5601

**Log Query Examples:**
```json
# Payment errors
{
  "query": {
    "match": {
      "event": "payment_failed"
    }
  }
}

# Slow transactions (>5 seconds)
{
  "query": {
    "range": {
      "duration": {
        "gte": 5000
      }
    }
  }
}

# Correlation ID tracking
{
  "query": {
    "match": {
      "correlationId": "550e8400-e29b-41d4-a716-446655440000"
    }
  }
}
```

## Production Deployment

### Security Hardening

1. **Environment Variables**:
   ```bash
   # Generate secure passwords
   openssl rand -base64 32  # For database password
   openssl rand -base64 64  # For JWT secret
   ```

2. **SSL Configuration**:
   ```bash
   # Generate SSL certificates
   mkdir -p docker/nginx/ssl
   openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
     -keyout docker/nginx/ssl/key.pem \
     -out docker/nginx/ssl/cert.pem
   
   # Update nginx.conf to enable HTTPS server block
   ```

3. **Network Security**:
   ```bash
   # Restrict metrics endpoint access
   # Update nginx.conf allow/deny rules
   
   # Use Docker secrets for sensitive data
   docker secret create db_password password.txt
   ```

### Performance Optimization

1. **Resource Limits**:
   ```yaml
   # Add to docker-compose.yml
   deploy:
     resources:
       limits:
         memory: 512M
         cpus: '0.5'
       reservations:
         memory: 256M
         cpus: '0.25'
   ```

2. **Database Tuning**:
   ```sql
   -- PostgreSQL optimization
   ALTER SYSTEM SET shared_buffers = '256MB';
   ALTER SYSTEM SET effective_cache_size = '1GB';
   ALTER SYSTEM SET maintenance_work_mem = '64MB';
   ```

3. **Redis Configuration**:
   ```bash
   # Add to redis container
   - maxmemory 256mb
   - maxmemory-policy allkeys-lru
   ```

### Backup Strategy

1. **Database Backup**:
   ```bash
   # Daily backup script
   #!/bin/bash
   DATE=$(date +%Y%m%d_%H%M%S)
   docker-compose exec postgres pg_dump -U payment_user payment_db > backup_$DATE.sql
   
   # Schedule with cron
   0 2 * * * /path/to/backup.sh
   ```

2. **Volume Backup**:
   ```bash
   # Backup all volumes
   docker run --rm -v payment_postgres-data:/data -v $(pwd):/backup ubuntu \
     tar czf /backup/postgres_backup.tar.gz /data
   ```

### Scaling

1. **Horizontal Scaling**:
   ```yaml
   # docker-compose.yml
   payment-api:
     deploy:
       replicas: 3
   
   # Update nginx upstream
   upstream payment_api {
     server payment-api-1:3000;
     server payment-api-2:3000;
     server payment-api-3:3000;
   }
   ```

2. **Load Balancing**:
   ```bash
   # Use external load balancer
   # Configure health checks
   # Implement circuit breakers
   ```

## Troubleshooting

### Common Issues

1. **Port Conflicts**:
   ```bash
   # Check port usage
   netstat -tulpn | grep :3000
   
   # Change ports in docker-compose.yml
   ports:
     - "3001:3000"  # Changed from 3000:3000
   ```

2. **Memory Issues**:
   ```bash
   # Increase Docker memory limit
   # Check container memory usage
   docker stats
   
   # Optimize application memory
   export NODE_OPTIONS="--max-old-space-size=512"
   ```

3. **Database Connection**:
   ```bash
   # Check database logs
   docker-compose logs postgres
   
   # Test connection
   docker-compose exec postgres psql -U payment_user payment_db
   ```

4. **Log Issues**:
   ```bash
   # Check log permissions
   ls -la logs/
   
   # Fix permissions
   sudo chown -R $USER:$USER logs/
   ```

### Performance Issues

1. **Slow API Response**:
   ```bash
   # Check metrics
   curl http://localhost:3000/metrics | grep duration
   
   # Check resource usage
   docker stats payment-api
   
   # Review logs
   docker-compose logs payment-api | grep -i error
   ```

2. **Database Performance**:
   ```sql
   -- Check slow queries
   SELECT query, mean_time, calls 
   FROM pg_stat_statements 
   ORDER BY mean_time DESC;
   
   -- Check connections
   SELECT count(*) FROM pg_stat_activity;
   ```

## Maintenance

### Regular Tasks

1. **Log Rotation** (Automatic via Docker):
   - Application logs: 14-day retention
   - Error logs: 30-day retention
   - Payment logs: 90-day retention

2. **Database Maintenance**:
   ```sql
   -- Weekly vacuum
   VACUUM ANALYZE;
   
   -- Monthly reindex
   REINDEX DATABASE payment_db;
   ```

3. **Monitoring**:
   ```bash
   # Check disk usage
   docker system df
   
   # Clean unused resources
   docker system prune -a
   ```

### Updates

1. **Application Updates**:
   ```bash
   # Pull latest code
   git pull origin main
   
   # Rebuild and restart
   docker-compose up -d --build payment-api
   ```

2. **Security Updates**:
   ```bash
   # Update base images
   docker-compose pull
   docker-compose up -d
   ```

This Docker setup provides a production-ready, scalable, and observable payment processing system with comprehensive monitoring, logging, and data persistence capabilities.