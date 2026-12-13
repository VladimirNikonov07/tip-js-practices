export function createShutdown({ server, pool, logger, timeoutMs = 10_000 }) {
  let pending;

  async function closeResources() {
    try {
      await new Promise((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      });
    } finally {
      await pool.end();
    }
  }

  async function stop(signal) {
    let timer;
    const timeoutError = new Error('Shutdown timeout');
    const deadline = new Promise((_resolve, reject) => {
      timer = setTimeout(reject, timeoutMs, timeoutError);
    });
    logger.info('shutdown_started', { signal });
    try {
      await Promise.race([closeResources(), deadline]);
      logger.info('shutdown_completed', { signal });
    } catch (error) {
      const reason = error === timeoutError ? 'timeout' : 'resource_close';
      logger.error('shutdown_failed', { signal, reason });
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  return (signal) => {
    pending ??= stop(signal);
    return pending;
  };
}
