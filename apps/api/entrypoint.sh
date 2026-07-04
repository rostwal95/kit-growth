#!/usr/bin/env bash
set -euo pipefail

echo "==> Ensuring gems are installed..."
bundle check || bundle install

echo "==> Preparing database (db:prepare)..."
bundle exec rails db:prepare

if [ -f /app/tmp/pids/server.pid ]; then
  echo "==> Removing stale Puma pid..."
  rm -f /app/tmp/pids/server.pid
fi

echo "==> Starting Rails server..."
bundle exec rails server -b 0.0.0.0 -p "${PORT:-3001}"
