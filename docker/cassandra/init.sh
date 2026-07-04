#!/usr/bin/env bash
set -euo pipefail

HOST="${CASSANDRA_HOST:-cassandra}"
PORT="${CASSANDRA_PORT:-9042}"

echo "Waiting for Cassandra at ${HOST}:${PORT} ..."
until cqlsh "${HOST}" "${PORT}" -e "DESCRIBE KEYSPACES" >/dev/null 2>&1; do
  sleep 2
done

echo "Applying schema (/init.cql) ..."
cqlsh "${HOST}" "${PORT}" -f /init.cql

echo "Cassandra schema initialized."
