import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from '../../src/app.js';
import { createPool } from '../../src/db.js';
import { createPostgresStore } from '../../src/store.js';
import { request, startServer } from '../support/http.js';

test('POST, PATCH and DELETE persist through HTTP in PostgreSQL', async () => {
  const connectionString = process.env.DATABASE_URL?.trim();
  assert.ok(connectionString, 'Для test:db требуется локальный DATABASE_URL.');

  const pool = createPool(connectionString);
  const store = createPostgresStore(pool);
  let running;
  try {
    assert.equal(await store.ping(), true);
    await store.reset();
    assert.equal((await store.listTasks()).length, 12);
    running = await startServer(createApp({ store }));

    const input = { title: 'Проверка качества', priority: 'high', categoryId: 2 };
    const created = await request(running.origin, '/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    assert.equal(created.response.status, 201);
    const { id } = created.body.data;
    const inserted = await pool.query(
      'SELECT title, priority, completed, category_id FROM public.tasks WHERE id = $1',
      [id],
    );
    assert.deepEqual(inserted.rows, [
      { title: input.title, priority: 'high', completed: false, category_id: 2 },
    ]);

    const path = '/api/tasks/' + id;
    assert.deepEqual((await request(running.origin, path)).body, created.body);
    const updated = await request(running.origin, path, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ completed: true }),
    });
    assert.equal(updated.response.status, 200);
    const read = () => pool.query('SELECT completed FROM public.tasks WHERE id = $1', [id]);
    assert.deepEqual((await read()).rows, [{ completed: true }]);

    const deleted = await request(running.origin, path, { method: 'DELETE' });
    assert.equal(deleted.response.status, 204);
    assert.equal((await read()).rowCount, 0);
  } finally {
    try {
      await running?.close();
    } finally {
      try {
        await store.reset();
      } finally {
        await pool.end();
      }
    }
  }
});
