import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from '../../src/app.js';
import { createFakeStore } from '../support/fake-store.js';
import { request, startServer } from '../support/http.js';

async function withApi(options, run) {
  const running = await startServer(createApp(options));
  try {
    await run(running.origin);
  } finally {
    await running.close();
  }
}

function json(value, method = 'POST') {
  return {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(value),
  };
}

test('health подтверждает БД и не раскрывает Express', async () => {
  await withApi({ store: createFakeStore() }, async (origin) => {
    const { response, body } = await request(origin, '/api/health');
    assert.equal(response.status, 200);
    assert.deepEqual(body, { data: { status: 'ok', database: 'connected' } });
    assert.equal(response.headers.get('x-powered-by'), null);
    assert.equal(response.headers.get('cache-control'), 'no-store');
  });
});

test('GET списка применяет четыре фильтра', async () => {
  await withApi({ store: createFakeStore() }, async (origin) => {
    const answer = await request(
      origin,
      '/api/tasks?completed=false&priority=high&categoryId=2&q=%D0%BC%D0%BE%D0%B4%D0%B5%D0%BB%D1%8C',
    );
    assert.equal(answer.response.status, 200);
    assert.deepEqual(
      answer.body.data.map((task) => task.id),
      [4],
    );
    assert.equal(answer.body.meta.total, 1);
  });
});

test('GET по id различает неверный, отсутствующий и существующий id', async () => {
  await withApi({ store: createFakeStore() }, async (origin) => {
    assert.equal((await request(origin, '/api/tasks/0')).response.status, 400);
    assert.equal((await request(origin, '/api/tasks/999')).response.status, 404);
    const found = await request(origin, '/api/tasks/4');
    assert.equal(found.response.status, 200);
    assert.equal(found.body.data.title, 'Подготовить модель задач');
  });
});

test('POST → PATCH → DELETE сохраняет контракт', async () => {
  await withApi({ store: createFakeStore() }, async (origin) => {
    const created = await request(
      origin,
      '/api/tasks',
      json({ title: '  Проверить тесты  ', priority: 'high', categoryId: 2 }),
    );
    assert.equal(created.response.status, 201);
    assert.equal(created.body.data.title, 'Проверить тесты');
    assert.equal(created.response.headers.get('location'), `/api/tasks/${created.body.data.id}`);

    const updated = await request(
      origin,
      `/api/tasks/${created.body.data.id}`,
      json({ completed: true }, 'PATCH'),
    );
    assert.equal(updated.response.status, 200);
    assert.equal(updated.body.data.completed, true);
    assert.equal(updated.body.data.title, 'Проверить тесты');

    const deleted = await request(origin, `/api/tasks/${created.body.data.id}`, {
      method: 'DELETE',
    });
    assert.equal(deleted.response.status, 204);
    assert.equal(deleted.body, null);
  });
});

test('debug reset доступен только при явном включении', async () => {
  await withApi({ store: createFakeStore() }, async (origin) => {
    assert.equal(
      (await request(origin, '/api/debug/reset', { method: 'POST' })).response.status,
      404,
    );
  });
  await withApi({ store: createFakeStore(), enableDebugReset: true }, async (origin) => {
    const answer = await request(origin, '/api/debug/reset', { method: 'POST' });
    assert.equal(answer.response.status, 200);
    assert.deepEqual(answer.body, { data: { reset: true, total: 3 } });
  });
});

test('POST отклоняет неверный media type, пустой и сломанный JSON', async () => {
  await withApi({ store: createFakeStore() }, async (origin) => {
    const cases = [
      ['text/plain', '{}', 415, 'UNSUPPORTED_MEDIA_TYPE'],
      ['application/json', '', 400, 'INVALID_JSON'],
      ['application/json', '{"title":', 400, 'INVALID_JSON'],
    ];
    for (const [type, body, status, code] of cases) {
      const answer = await request(origin, '/api/tasks', {
        method: 'POST',
        headers: { 'Content-Type': type },
        body,
      });
      assert.equal(answer.response.status, status);
      assert.equal(answer.body.error.code, code);
    }
  });
});

test('валидация отклоняет неизвестное поле и несуществующую категорию без изменения данных', async () => {
  const store = createFakeStore();
  const original = await store.listTasks();
  await withApi({ store }, async (origin) => {
    const answer = await request(
      origin,
      '/api/tasks/4',
      json({ title: 'Другое название', categoryId: 999, extra: 1 }, 'PATCH'),
    );
    assert.equal(answer.response.status, 400);
    assert.equal(answer.body.error.code, 'VALIDATION_ERROR');
    assert.match(answer.body.error.details.categoryId, /не найдена/);
    assert.match(answer.body.error.details.extra, /Неизвестное/);
    assert.deepEqual(await store.listTasks(), original);
  });
});

test('405 содержит Allow, а OPTIONS возвращает CORS-заголовки', async () => {
  await withApi({ store: createFakeStore() }, async (origin) => {
    const denied = await request(origin, '/api/tasks', { method: 'PUT' });
    assert.equal(denied.response.status, 405);
    assert.equal(denied.response.headers.get('allow'), 'GET, HEAD, POST, OPTIONS');
    assert.equal(denied.body.error.code, 'METHOD_NOT_ALLOWED');

    const preflight = await request(origin, '/api/tasks', { method: 'OPTIONS' });
    assert.equal(preflight.response.status, 204);
    assert.equal(preflight.response.headers.get('access-control-allow-origin'), '*');
    assert.match(preflight.response.headers.get('access-control-allow-methods'), /\bPATCH\b/);
    assert.match(preflight.response.headers.get('access-control-allow-headers'), /Content-Type/i);
    assert.equal(preflight.body, null);
  });
});

test('SQLSTATE внешнего ключа и соединения переводятся в безопасные ошибки API', async () => {
  for (const [state, status, publicCode] of [
    ['23503', 400, 'VALIDATION_ERROR'],
    ['08006', 503, 'DATABASE_UNAVAILABLE'],
  ]) {
    const store = createFakeStore();
    store.createTask = async () => {
      throw Object.assign(new Error('internal database detail'), { code: state });
    };
    await withApi({ store }, async (origin) => {
      const input = { title: 'Проверка', priority: 'low', categoryId: 1 };
      const answer = await request(origin, '/api/tasks', json(input));
      assert.equal(answer.response.status, status);
      assert.equal(answer.body.error.code, publicCode);
      assert.ok(!JSON.stringify(answer.body).includes(state));
      assert.doesNotMatch(JSON.stringify(answer.body), /internal database detail/);
    });
  }
});

test('гонка удаления между requireTask и PATCH возвращает 404', async () => {
  const store = createFakeStore();
  const getTask = store.getTask;
  store.getTask = async (id) => {
    const task = await getTask(id);
    await store.deleteTask(id);
    return task;
  };
  await withApi({ store }, async (origin) => {
    const answer = await request(origin, '/api/tasks/4', json({ completed: true }, 'PATCH'));
    assert.equal(answer.response.status, 404);
    assert.equal(answer.body.error.code, 'TASK_NOT_FOUND');
    assert.equal(await getTask(4), null);
  });
});

test('вариант 7: неизвестная ошибка драйвера возвращает безопасный ответ 500', async () => {
  const store = createFakeStore();
  store.listTasks = async () => {
    throw Object.assign(new Error('internal driver detail'), { code: 'XX000' });
  };
  await withApi({ store }, async (origin) => {
    const answer = await request(origin, '/api/tasks');
    assert.equal(answer.response.status, 500);
    assert.deepEqual(answer.body, {
      error: { code: 'INTERNAL_ERROR', message: 'Внутренняя ошибка API.' },
    });
  });
});
