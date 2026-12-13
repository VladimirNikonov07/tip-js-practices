import { readFile } from 'node:fs/promises';
import { Pool } from 'pg';

const connectionString = process.env.DATABASE_URL?.trim();
if (!connectionString) {
  throw new Error('Для подготовки базы требуется DATABASE_URL.');
}

const pool = new Pool({ connectionString, max: 1, connectionTimeoutMillis: 5000 });

try {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(145505)');
    const { rows } = await client.query(
      "SELECT to_regclass('public.categories') AS categories, to_regclass('public.tasks') AS tasks",
    );
    const { categories, tasks } = rows[0];
    if (!categories && !tasks) {
      const schema = await readFile(new URL('../sql/01_schema.sql', import.meta.url), 'utf8');
      const seed = await readFile(new URL('../sql/02_seed.sql', import.meta.url), 'utf8');
      await client.query(schema);
      await client.query(seed);
    } else if (!categories || !tasks) {
      throw new Error('Учебная схема неполная. Проверьте выбранную базу.');
    }
    await client.query('COMMIT');
    console.log('Схема и исходные данные PostgreSQL подготовлены.');
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
} finally {
  await pool.end();
}
