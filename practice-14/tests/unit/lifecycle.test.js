import assert from 'node:assert/strict';
import test from 'node:test';
import { createShutdown } from '../../src/lifecycle.js';

function setup(timeoutMs) {
  const calls = [];
  let complete;
  const logger = {
    info: (event, fields) => calls.push([event, fields]),
    error: (event, fields) => calls.push([event, fields]),
  };
  const server = {
    close(callback) {
      calls.push('server.close');
      complete = callback;
    },
  };
  const pool = {
    async end() {
      calls.push('pool.end');
    },
  };
  return {
    calls,
    complete: () => complete(),
    shutdown: createShutdown({ server, pool, logger, timeoutMs }),
  };
}

test('shutdown прекращает приём запросов, закрывает pool и пишет итоговый лог', async () => {
  const { calls, complete, shutdown } = setup();
  const pending = shutdown('SIGTERM');
  assert.deepEqual(calls, [['shutdown_started', { signal: 'SIGTERM' }], 'server.close']);
  complete();
  await pending;
  assert.deepEqual(calls, [
    ['shutdown_started', { signal: 'SIGTERM' }],
    'server.close',
    'pool.end',
    ['shutdown_completed', { signal: 'SIGTERM' }],
  ]);
});

test('повторный shutdown возвращает тот же promise и не закрывает ресурсы дважды', async () => {
  const { calls, complete, shutdown } = setup();
  const pending = shutdown('SIGINT');
  assert.equal(shutdown('SIGTERM'), pending);
  complete();
  await pending;
  assert.equal(calls.filter((call) => call === 'server.close').length, 1);
  assert.equal(calls.filter((call) => call === 'pool.end').length, 1);
});

test('shutdown завершается ошибкой после ограниченного таймаута', async () => {
  const { calls, complete, shutdown } = setup(10);
  await assert.rejects(shutdown('SIGTERM'), /Shutdown timeout/);
  assert.deepEqual(calls.at(-1), ['shutdown_failed', { signal: 'SIGTERM', reason: 'timeout' }]);
  complete();
});
