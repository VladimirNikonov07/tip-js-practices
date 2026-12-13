import assert from 'node:assert/strict';
import test from 'node:test';
import { readConfig } from '../../src/config.js';

test('readConfig читает полную корректную конфигурацию', () => {
  const config = readConfig({
    API_PORT: '5513',
    DATABASE_URL: 'postgresql://user:password@127.0.0.1:5432/test',
    ENABLE_DEBUG_RESET: 'true',
  });
  assert.deepEqual(config, {
    port: 5513,
    connectionString: 'postgresql://user:password@127.0.0.1:5432/test',
    enableDebugReset: true,
  });
});

test('readConfig использует безопасные значения по умолчанию', () => {
  const config = readConfig({ DATABASE_URL: 'postgresql://example' });
  assert.equal(config.port, 5505);
  assert.equal(config.enableDebugReset, false);
});

test('readConfig отклоняет отсутствие DATABASE_URL и строку из пробелов', () => {
  assert.throws(() => readConfig({}), /DATABASE_URL/);
  assert.throws(() => readConfig({ DATABASE_URL: '   ' }), /DATABASE_URL/);
});

test('readConfig отклоняет порт вне диапазона и проверяет допустимые границы', () => {
  const DATABASE_URL = 'postgresql://example';
  for (const API_PORT of ['abc', '1.5', '1023', '65536', ' 5505 ']) {
    assert.throws(() => readConfig({ DATABASE_URL, API_PORT }), /API_PORT/);
  }
  for (const port of [1024, 65535]) {
    assert.equal(readConfig({ DATABASE_URL, API_PORT: String(port) }).port, port);
  }
});

test('readConfig принимает только true или false для ENABLE_DEBUG_RESET', () => {
  const DATABASE_URL = 'postgresql://example';
  assert.equal(readConfig({ DATABASE_URL, ENABLE_DEBUG_RESET: 'false' }).enableDebugReset, false);
  for (const ENABLE_DEBUG_RESET of ['1', 'TRUE', '']) {
    assert.throws(() => readConfig({ DATABASE_URL, ENABLE_DEBUG_RESET }), /ENABLE_DEBUG_RESET/);
  }
});
