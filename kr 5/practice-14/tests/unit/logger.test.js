import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import test from 'node:test';
import { createLogger, requestLogger } from '../../src/logger.js';

function collect(level) {
  const lines = [];
  const logger = createLogger({
    level,
    output: (line) => lines.push(line),
    clock: () => new Date('2026-12-13T12:00:00Z'),
  });
  return { logger, lines };
}

test('logger пишет одну JSON-запись с обязательными полями', () => {
  const { logger, lines } = collect();
  logger.info('server_started', { port: 5505 });
  assert.equal(lines.length, 1);
  assert.equal(lines[0].split('\n').length, 2);
  assert.deepEqual(JSON.parse(lines[0]), {
    timestamp: '2026-12-13T12:00:00.000Z',
    level: 'info',
    event: 'server_started',
    port: 5505,
  });
});

test('logger отбрасывает события ниже настроенного уровня', () => {
  const { logger, lines } = collect('warn');
  logger.debug('debug_event');
  logger.info('info_event');
  logger.warn('warn_event');
  logger.error('error_event');
  assert.deepEqual(
    lines.map((line) => JSON.parse(line).level),
    ['warn', 'error'],
  );
});

test('logger скрывает password, authorization, cookie и connectionString', () => {
  const { logger, lines } = collect();
  const source = {
    Password: 'fixture',
    request: { Authorization: 'fixture', id: 8 },
    connections: [{ Cookie: 'fixture', connectionString: 'fixture' }],
    cause: null,
  };
  logger.warn('example', source);
  assert.doesNotMatch(lines[0], /fixture/);
  const entry = JSON.parse(lines[0]);
  assert.equal(entry.Password, '[REDACTED]');
  assert.deepEqual(entry.request, { Authorization: '[REDACTED]', id: 8 });
  assert.deepEqual(entry.connections, [{ Cookie: '[REDACTED]', connectionString: '[REDACTED]' }]);
  assert.equal(entry.cause, null);
  assert.equal(source.Password, 'fixture');
});

test('requestLogger возвращает X-Request-Id и фиксирует метод, путь, статус и durationMs', () => {
  const { logger, lines } = collect();
  const time = [2, 6.2];
  const middleware = requestLogger({
    logger,
    createRequestId: () => 'request-fixture',
    clock: () => time.shift(),
  });
  const headers = new Map();
  const req = { method: 'GET', path: '/api/tasks', originalUrl: '/api/tasks?q=fixture' };
  const res = Object.assign(new EventEmitter(), {
    statusCode: 200,
    set: (name, value) => headers.set(name, value),
  });
  let nextCalls = 0;
  middleware(req, res, () => {
    nextCalls += 1;
  });
  assert.equal(nextCalls, 1);
  assert.equal(headers.get('X-Request-Id'), 'request-fixture');
  assert.deepEqual(lines, []);
  res.emit('finish');
  assert.deepEqual(JSON.parse(lines[0]), {
    timestamp: '2026-12-13T12:00:00.000Z',
    level: 'info',
    event: 'http_request',
    requestId: 'request-fixture',
    method: 'GET',
    path: '/api/tasks',
    status: 200,
    durationMs: 4.2,
  });
});
