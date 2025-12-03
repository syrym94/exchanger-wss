#!/bin/bash

# Setup script for Exchanger WSS Service

echo "==================================="
echo "Exchanger WSS Service Setup"
echo "==================================="
echo ""

# Check if .env exists
if [ -f .env ]; then
    echo "✓ .env file found"
else
    echo "Creating .env file from .env.example..."
    cp .env.example .env
    echo "⚠ Please edit .env file with your configuration"
    exit 1
fi

# Create logs directory
if [ ! -d "logs" ]; then
    echo "Creating logs directory..."
    mkdir -p logs
    echo "✓ Logs directory created"
else
    echo "✓ Logs directory exists"
fi

# Check if Docker is installed
if command -v docker &> /dev/null; then
    echo "✓ Docker is installed"
else
    echo "✗ Docker is not installed. Please install Docker first."
    exit 1
fi

# Check if Docker Compose is installed
if command -v docker-compose &> /dev/null; then
    echo "✓ Docker Compose is installed"
else
    echo "✗ Docker Compose is not installed. Please install Docker Compose first."
    exit 1
fi

echo ""
echo "==================================="
echo "Setup complete!"
echo "==================================="
echo ""
echo "Next steps:"
echo "1. Edit .env file with your configuration"
echo "2. Run: docker-compose up -d"
echo "3. Check logs: docker-compose logs -f exchanger-wss"
echo ""

