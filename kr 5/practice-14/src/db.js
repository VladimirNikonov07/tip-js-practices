import { Pool } from 'pg';

export function createPool(connectionString, logger) {
  const pool = new Pool({
    connectionString,
    max: 5,
    connectionTimeoutMillis: 3000,
    query_timeout: 3000,
    idleTimeoutMillis: 10000,
    allowExitOnIdle: true,
  });
  pool.on('error', () => logger?.error('postgres_idle_client_error'));
  return pool;
}
