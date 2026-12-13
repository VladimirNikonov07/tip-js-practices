const environments = new Set(['development', 'test', 'production']);
const logLevels = new Set(['debug', 'info', 'warn', 'error']);

function parsePort(raw) {
  if (!/^\d+$/.test(raw)) {
    throw new Error('API_PORT должен быть целым числом от 1024 до 65535.');
  }
  const port = Number(raw);
  if (!Number.isInteger(port) || port < 1024 || port > 65535) {
    throw new Error('API_PORT должен быть целым числом от 1024 до 65535.');
  }
  return port;
}

function parseBoolean(raw, name) {
  if (raw === undefined) {
    return false;
  }
  if (raw === 'true') {
    return true;
  }
  if (raw === 'false') {
    return false;
  }
  throw new Error(`${name} должен быть true или false.`);
}

export function readConfig(env = process.env) {
  const connectionString = env.DATABASE_URL?.trim();
  if (!connectionString) {
    throw new Error('Не задан DATABASE_URL. Создайте .env по образцу .env.example.');
  }
  const host = env.API_HOST ?? '127.0.0.1';
  if (host.length === 0 || host.length > 255 || /\s/.test(host)) {
    throw new Error('API_HOST должен содержать от 1 до 255 символов без пробелов.');
  }
  const environment = env.NODE_ENV ?? 'development';
  if (!environments.has(environment)) {
    throw new Error('NODE_ENV должен быть development, test или production.');
  }
  const logLevel = env.LOG_LEVEL ?? 'info';
  if (!logLevels.has(logLevel)) {
    throw new Error('LOG_LEVEL должен быть debug, info, warn или error.');
  }
  const releaseVersion = env.RELEASE_VERSION ?? '0.0.0-local';
  if (!/^[a-zA-Z0-9._-]{1,64}$/.test(releaseVersion)) {
    throw new Error('RELEASE_VERSION должен содержать от 1 до 64 допустимых символов.');
  }
  const enableDebugReset = parseBoolean(env.ENABLE_DEBUG_RESET, 'ENABLE_DEBUG_RESET');
  if (environment === 'production' && enableDebugReset) {
    throw new Error('ENABLE_DEBUG_RESET=true запрещён в production.');
  }
  return {
    host,
    port: parsePort(env.API_PORT ?? '5505'),
    connectionString,
    enableDebugReset,
    environment,
    logLevel,
    releaseVersion,
  };
}
