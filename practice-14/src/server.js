import { once } from 'node:events';
import { createApp } from './app.js';
import { readConfig } from './config.js';
import { createPool } from './db.js';
import { createShutdown } from './lifecycle.js';
import { createLogger } from './logger.js';
import { createPostgresStore } from './store.js';

let logger = createLogger();
let pool;

try {
  const config = readConfig();
  logger = createLogger({ level: config.logLevel });
  pool = createPool(config.connectionString, logger);
  const store = createPostgresStore(pool);
  const server = createApp({
    store,
    enableDebugReset: config.enableDebugReset,
    logger,
    releaseVersion: config.releaseVersion,
  }).listen(config.port, config.host);

  await once(server, 'listening');
  logger.info('server_started', {
    host: config.host,
    port: config.port,
    version: config.releaseVersion,
  });
  const shutdown = createShutdown({ server, pool, logger });
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, async () => {
      try {
        await shutdown(signal);
        process.exitCode = 0;
      } catch {
        process.exitCode = 1;
        server.closeAllConnections();
        process.stdout.write('', () => process.exit(1));
      }
    });
  }
} catch (error) {
  const reason = error.code === 'EADDRINUSE' ? 'port_in_use' : 'invalid_config_or_listen_error';
  logger.error('server_start_failed', { reason });
  await pool?.end().catch(() => {
    logger.error('postgres_pool_close_failed');
  });
  process.exitCode = 1;
}
