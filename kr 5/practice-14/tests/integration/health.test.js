import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from '../../src/app.js';
import { request, startServer } from '../support/http.js';

function healthTest(name, store, run, readyTimeoutMs) {
  test(name, async () => {
    const running = await startServer(
      createApp({ store, releaseVersion: '1.0.0', readyTimeoutMs }),
    );
    try {
      await run(running.origin);
    } finally {
      await running.close();
    }
  });
}

healthTest(
  'GET /health/live отвечает 200 без обращения к PostgreSQL',
  {
    async ping() {
      assert.fail('Liveness не должен вызывать ping');
    },
  },
  async (origin) => {
    const { response, body } = await request(origin, '/health/live');
    assert.equal(response.status, 200);
    assert.deepEqual(body, { status: 'ok' });
  },
);

healthTest(
  'GET /health/ready отвечает 200 и сообщает версию при доступной базе',
  { ping: async () => true },
  async (origin) => {
    const { response, body } = await request(origin, '/health/ready');
    assert.equal(response.status, 200);
    assert.deepEqual(body, { status: 'ready', version: '1.0.0' });
  },
);

healthTest(
  'GET /health/ready отвечает 503 без внутренних деталей при отказе базы',
  {
    async ping() {
      throw Object.assign(new Error('internal driver detail'), { code: '08006' });
    },
  },
  async (origin) => {
    const { response, body } = await request(origin, '/health/ready');
    assert.equal(response.status, 503);
    assert.deepEqual(body, { status: 'not_ready', version: '1.0.0' });
  },
);

healthTest(
  'вариант 3: зависший ping завершается ответом 503 по таймауту',
  { ping: () => new Promise(() => {}) },
  async (origin) => {
    const { response, body } = await request(origin, '/health/ready', {
      signal: AbortSignal.timeout(1000),
    });
    assert.equal(response.status, 503);
    assert.deepEqual(body, { status: 'not_ready', version: '1.0.0' });
  },
  20,
);
