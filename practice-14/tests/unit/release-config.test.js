import assert from 'node:assert/strict';
import test from 'node:test';
import { readConfig } from '../../src/config.js';

const base = { DATABASE_URL: 'postgresql://example' };

test('readConfig читает API_HOST и отклоняет пробельное значение', () => {
  assert.equal(readConfig({ ...base, API_HOST: '0.0.0.0' }).host, '0.0.0.0');
  for (const API_HOST of ['', ' ', 'localhost host', 'a'.repeat(256)]) {
    assert.throws(() => readConfig({ ...base, API_HOST }), /API_HOST/);
  }
});

test('readConfig применяет безопасные значения NODE_ENV, LOG_LEVEL и RELEASE_VERSION', () => {
  const config = readConfig(base);
  assert.equal(config.host, '127.0.0.1');
  assert.equal(config.environment, 'development');
  assert.equal(config.logLevel, 'info');
  assert.equal(config.releaseVersion, '0.0.0-local');

  const production = readConfig({
    ...base,
    NODE_ENV: 'production',
    LOG_LEVEL: 'warn',
    RELEASE_VERSION: '1.0.0',
  });
  assert.equal(production.environment, 'production');
  assert.equal(production.logLevel, 'warn');
  assert.equal(production.releaseVersion, '1.0.0');
});

test('readConfig отклоняет неизвестные environment, log level и release version', () => {
  assert.throws(() => readConfig({ ...base, NODE_ENV: 'staging' }), /NODE_ENV/);
  assert.throws(() => readConfig({ ...base, LOG_LEVEL: 'verbose' }), /LOG_LEVEL/);
  assert.throws(
    () => readConfig({ ...base, RELEASE_VERSION: '1.0 / candidate' }),
    /RELEASE_VERSION/,
  );
});

test('readConfig запрещает ENABLE_DEBUG_RESET=true в production', () => {
  assert.throws(
    () => readConfig({ ...base, NODE_ENV: 'production', ENABLE_DEBUG_RESET: 'true' }),
    /ENABLE_DEBUG_RESET=true запрещён/,
  );
  assert.equal(
    readConfig({ ...base, NODE_ENV: 'production', ENABLE_DEBUG_RESET: 'false' }).enableDebugReset,
    false,
  );
});
