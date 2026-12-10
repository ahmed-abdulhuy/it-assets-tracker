#!/bin/bash
set -e


echo "Creating database backup..."
"$(dirname "$0")/backup-db.sh"

echo "Pulling latest code..."
git pull origin production

echo "Building containers..."
docker compose -f docker-compose.prod.yml up -d --build