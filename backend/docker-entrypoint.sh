#!/bin/sh
set -e

echo "Applying database migrations..."
npx prisma migrate deploy

if [ "$SEED_ON_START" = "true" ]; then
  echo "Seeding sample data..."
  node dist/database/seed.js
fi

exec node dist/main.js
