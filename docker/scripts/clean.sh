#!/bin/bash

# Docker Clean Script for Payment API

set -e

echo "🧹 Cleaning Payment API Docker Environment..."

# Stop all containers
echo "🛑 Stopping containers..."
docker-compose -f docker-compose.dev.yml down 2>/dev/null || true
docker-compose down 2>/dev/null || true

# Remove containers
echo "🗑️  Removing containers..."
docker-compose -f docker-compose.dev.yml rm -f 2>/dev/null || true
docker-compose rm -f 2>/dev/null || true

# Clean option
if [ "$1" = "--all" ] || [ "$1" = "-a" ]; then
    echo "💣 Performing deep clean..."
    
    # Remove volumes
    echo "📦 Removing volumes..."
    docker volume rm $(docker volume ls -q | grep payment) 2>/dev/null || true
    
    # Remove images
    echo "🖼️  Removing images..."
    docker rmi $(docker images --format "{{.Repository}}:{{.Tag}}" | grep payment) 2>/dev/null || true
    
    # Remove unused networks
    echo "🌐 Cleaning networks..."
    docker network prune -f
    
    # Clean logs
    echo "📝 Cleaning logs..."
    rm -rf logs/*
    
elif [ "$1" = "--volumes" ] || [ "$1" = "-v" ]; then
    echo "📦 Removing volumes only..."
    docker volume rm $(docker volume ls -q | grep payment) 2>/dev/null || true
    
elif [ "$1" = "--logs" ] || [ "$1" = "-l" ]; then
    echo "📝 Cleaning logs only..."
    rm -rf logs/*
    mkdir -p logs
fi

echo ""
echo "✅ Cleanup completed!"
echo ""
echo "📚 Clean options:"
echo "   --all, -a:     Remove everything (containers, volumes, images, logs)"
echo "   --volumes, -v: Remove volumes only"
echo "   --logs, -l:    Clean logs only"
echo ""
echo "🚀 To start fresh: ./docker/scripts/start.sh [dev|prod]"