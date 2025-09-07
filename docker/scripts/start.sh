#!/bin/bash

# Docker Compose Start Script for Payment API

set -e

echo "🚀 Starting Payment API Docker Environment..."

# Check if .env file exists
if [ ! -f .env ]; then
    echo "⚠️  .env file not found. Copying from .env.docker template..."
    cp .env.docker .env
    echo "✅ Please update .env with your actual configuration values"
fi

# Create logs directory
mkdir -p logs

# Start services based on environment
if [ "$1" = "dev" ] || [ "$1" = "development" ]; then
    echo "🔧 Starting development environment..."
    docker-compose -f docker-compose.dev.yml up -d
    
    echo "📊 Development services started:"
    echo "   - Payment API: http://localhost:3000"
    echo "   - Debug Port: localhost:9229"
    echo "   - PostgreSQL: localhost:5432"
    echo "   - Redis: localhost:6379"
    echo "   - Prometheus: http://localhost:9090"
    
elif [ "$1" = "prod" ] || [ "$1" = "production" ]; then
    echo "🏭 Starting production environment..."
    docker-compose up -d
    
    echo "📊 Production services started:"
    echo "   - Payment API: http://localhost:3000"
    echo "   - Nginx Proxy: http://localhost:80"
    echo "   - Grafana: http://localhost:3001"
    echo "   - Prometheus: http://localhost:9090"
    echo "   - Kibana: http://localhost:5601"
    echo "   - Elasticsearch: http://localhost:9200"
    
else
    echo "📋 Usage: $0 [dev|prod]"
    echo "   dev:  Start development environment"
    echo "   prod: Start production environment"
    exit 1
fi

# Wait for services to be ready
echo "⏳ Waiting for services to be ready..."
sleep 10

# Health check
echo "🔍 Checking service health..."
if curl -f http://localhost:3000/health > /dev/null 2>&1; then
    echo "✅ Payment API is healthy"
else
    echo "❌ Payment API health check failed"
fi

echo ""
echo "🎉 Environment started successfully!"
echo ""
echo "📚 Useful commands:"
echo "   - View logs: docker-compose logs -f payment-api"
echo "   - Stop services: ./docker/scripts/stop.sh"
echo "   - View status: docker-compose ps"
echo ""
echo "🔗 Access URLs:"
echo "   - API Health: http://localhost:3000/health"
echo "   - API Metrics: http://localhost:3000/metrics"
echo "   - API Docs: http://localhost:3000/api"