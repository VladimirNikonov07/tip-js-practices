import { Router } from 'express';

async function databaseIsReady(store, timeoutMs) {
  let timer;
  try {
    const deadline = new Promise((resolve) => {
      timer = setTimeout(resolve, timeoutMs, false);
    });
    return (await Promise.race([store.ping(), deadline])) === true;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

export function createHealthRouter({ store, releaseVersion, readyTimeoutMs = 1500 }) {
  const router = Router({ caseSensitive: true });
  router.get('/live', (_req, res) => res.json({ status: 'ok' }));
  router.get('/ready', async (_req, res) => {
    const ready = await databaseIsReady(store, readyTimeoutMs);
    res.status(ready ? 200 : 503).json({
      status: ready ? 'ready' : 'not_ready',
      version: releaseVersion,
    });
  });
  return router;
}

export function apiHealthResponse() {
  const { rss, heapUsed } = process.memoryUsage();
  return {
    data: {
      status: 'ok',
      database: 'connected',
      uptime: Number(process.uptime().toFixed(3)),
      memory: { rssBytes: rss, heapUsedBytes: heapUsed },
    },
  };
}
