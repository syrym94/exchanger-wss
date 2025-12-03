#!/bin/bash

# Verification script for Exchanger WSS Service setup

echo "============================================"
echo "Exchanger WSS - Setup Verification"
echo "============================================"
echo ""

# Color codes
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Check counters
PASS=0
FAIL=0

# Function to check
check() {
    if [ $? -eq 0 ]; then
        echo -e "${GREEN}✓${NC} $1"
        ((PASS++))
    else
        echo -e "${RED}✗${NC} $1"
        ((FAIL++))
    fi
}

# Check files exist
echo "Checking required files..."
[ -f .env ] && check ".env file exists" || { echo -e "${RED}✗${NC} .env file missing"; ((FAIL++)); }
[ -f package.json ] && check "package.json exists" || { echo -e "${RED}✗${NC} package.json missing"; ((FAIL++)); }
[ -f server.js ] && check "server.js exists" || { echo -e "${RED}✗${NC} server.js missing"; ((FAIL++)); }
[ -f Dockerfile ] && check "Dockerfile exists" || { echo -e "${RED}✗${NC} Dockerfile missing"; ((FAIL++)); }
[ -f docker-compose.yml ] && check "docker-compose.yml exists" || { echo -e "${RED}✗${NC} docker-compose.yml missing"; ((FAIL++)); }

echo ""
echo "Checking directories..."
[ -d db ] && check "db/ directory exists" || { echo -e "${RED}✗${NC} db/ missing"; ((FAIL++)); }
[ -d handlers ] && check "handlers/ directory exists" || { echo -e "${RED}✗${NC} handlers/ missing"; ((FAIL++)); }
[ -d middleware ] && check "middleware/ directory exists" || { echo -e "${RED}✗${NC} middleware/ missing"; ((FAIL++)); }
[ -d utils ] && check "utils/ directory exists" || { echo -e "${RED}✗${NC} utils/ missing"; ((FAIL++)); }
[ -d logs ] && check "logs/ directory exists" || { echo -e "${RED}✗${NC} logs/ missing"; ((FAIL++)); }

echo ""
echo "Checking environment configuration..."

if [ -f .env ]; then
    # Check required env variables
    grep -q "MONGO_URI=" .env && check "MONGO_URI configured" || { echo -e "${YELLOW}⚠${NC} MONGO_URI not set"; }
    grep -q "REDIS_URI=" .env && check "REDIS_URI configured" || { echo -e "${YELLOW}⚠${NC} REDIS_URI not set"; }
    grep -q "SESSION_SECRET=" .env && check "SESSION_SECRET configured" || { echo -e "${YELLOW}⚠${NC} SESSION_SECRET not set"; }
fi

echo ""
echo "Checking system dependencies..."

# Check Docker
if command -v docker &> /dev/null; then
    check "Docker installed"
    docker --version
else
    echo -e "${RED}✗${NC} Docker not installed"
    ((FAIL++))
fi

# Check Docker Compose
if command -v docker-compose &> /dev/null; then
    check "Docker Compose installed"
    docker-compose --version
else
    echo -e "${RED}✗${NC} Docker Compose not installed"
    ((FAIL++))
fi

# Check Node.js (optional)
if command -v node &> /dev/null; then
    check "Node.js installed (optional)"
    node --version
else
    echo -e "${YELLOW}⚠${NC} Node.js not installed (optional for local development)"
fi

echo ""
echo "============================================"
echo "Verification Results"
echo "============================================"
echo -e "${GREEN}Passed:${NC} $PASS"
echo -e "${RED}Failed:${NC} $FAIL"
echo ""

if [ $FAIL -eq 0 ]; then
    echo -e "${GREEN}✓ All checks passed!${NC}"
    echo ""
    echo "You can now start the service with:"
    echo "  docker-compose up -d"
    echo ""
    exit 0
else
    echo -e "${RED}✗ Some checks failed. Please fix the issues above.${NC}"
    echo ""
    exit 1
fi

