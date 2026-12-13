import { randomUUID } from 'node:crypto';

const severity = { debug: 10, info: 20, warn: 30, error: 40 };
const secrets = new Set(['password', 'authorization', 'cookie', 'connectionstring']);

function redact(value) {
  if (Array.isArray(value)) {
    return value.map(redact);
  }
  if (value === null || typeof value !== 'object') {
    return value;
  }
  return Object.fromEntries(
    Object.entries(value).map(([key, field]) => [
      key,
      secrets.has(key.toLowerCase()) ? '[REDACTED]' : redact(field),
    ]),
  );
}

export function createLogger({
  level = 'info',
  output = (line) => process.stdout.write(line),
  clock = () => new Date(),
} = {}) {
  return Object.fromEntries(
    Object.entries(severity).map(([name, weight]) => [
      name,
      (event, fields = {}) => {
        if (weight >= severity[level]) {
          const entry = { ...redact(fields), timestamp: clock().toISOString(), level: name, event };
          output(JSON.stringify(entry) + '\n');
        }
      },
    ]),
  );
}

export function requestLogger({
  logger,
  createRequestId = randomUUID,
  clock = () => performance.now(),
}) {
  return (req, res, next) => {
    const requestId = createRequestId();
    const started = clock();
    const { method, path } = req;
    res.set('X-Request-Id', requestId);
    res.once('finish', () => {
      logger.info('http_request', {
        requestId,
        method,
        path,
        status: res.statusCode,
        durationMs: Number((clock() - started).toFixed(2)),
      });
    });
    next();
  };
}
