#!/bin/bash

# Docker Compose Stop Script for Payment API

set -e

echo "🛑 Stopping Payment API Docker Environment..."

# Check if development or production
if [ "$1" = "dev" ] || [ "$1" = "development" ]; then
    echo "🔧 Stopping development environment..."
    docker-compose -f docker-compose.dev.yml down
    
elif [ "$1" = "prod" ] || [ "$1" = "production" ]; then
    echo "🏭 Stopping production environment..."
    docker-compose down
    
else
    # Auto-detect and stop both if no argument provided
    echo "🔍 Auto-detecting environment..."
    
    # Check if dev containers are running
    if docker-compose -f docker-compose.dev.yml ps -q | grep -q .; then
        echo "🔧 Stopping development environment..."
        docker-compose -f docker-compose.dev.yml down
    fi
    
    # Check if prod containers are running
    if docker-compose ps -q | grep -q .; then
        echo "🏭 Stopping production environment..."
        docker-compose down
    fi
fi

echo ""
echo "✅ Environment stopped successfully!"
echo ""
echo "📚 Other useful commands:"
echo "   - Start: ./docker/scripts/start.sh [dev|prod]"
echo "   - Clean: ./docker/scripts/clean.sh"
echo "   - Logs: docker-compose logs payment-api"