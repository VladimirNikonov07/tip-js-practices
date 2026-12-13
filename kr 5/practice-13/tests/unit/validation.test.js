import assert from 'node:assert/strict';
import test from 'node:test';
import { ApiError } from '../../src/errors.js';
import { validateTaskInput } from '../../src/task-validation.js';
import { parseFilters, parsePositiveId } from '../../src/validation.js';

const categories = new Set([1, 2, 3]);

test('parsePositiveId принимает диапазон integer PostgreSQL', () => {
  assert.equal(parsePositiveId('1'), 1);
  assert.equal(parsePositiveId('2147483647'), 2147483647);
});

test('parsePositiveId отклоняет неоднозначные и недопустимые значения', () => {
  for (const value of ['0', '-1', '+1', '01', '1.0', ' 1', '2147483648', 'abc']) {
    assert.equal(parsePositiveId(value), null, value);
  }
});

test('parseFilters разбирает полный набор фильтров', () => {
  const params = new URLSearchParams({
    completed: 'false',
    priority: 'high',
    categoryId: '2',
    q: '  ПРОВЕР  ',
  });
  assert.deepEqual(parseFilters(params), {
    completed: false,
    priority: 'high',
    categoryId: 2,
    q: 'ПРОВЕР',
  });
});

test('parseFilters возвращает нейтральные значения без query', () => {
  assert.deepEqual(parseFilters(new URLSearchParams()), {
    completed: null,
    priority: null,
    categoryId: null,
    q: '',
  });
});

test('parseFilters отклоняет неизвестный и повторённый параметр', () => {
  assert.throws(
    () => parseFilters(new URLSearchParams('page=1')),
    (error) => error instanceof ApiError && error.code === 'INVALID_QUERY',
  );
  assert.throws(
    () => parseFilters(new URLSearchParams('q=a&q=b')),
    (error) => error instanceof ApiError && error.code === 'INVALID_QUERY',
  );
});

test('validateTaskInput нормализует POST без изменения исходного объекта', () => {
  const source = { title: '  Новая задача  ', priority: 'medium', categoryId: 2 };
  const result = validateTaskInput(source, { categoryIds: categories });
  assert.deepEqual(result, { title: 'Новая задача', priority: 'medium', categoryId: 2 });
  assert.equal(source.title, '  Новая задача  ');
  assert.notEqual(result, source);
});

test('validateTaskInput сохраняет false при частичном обновлении', () => {
  assert.deepEqual(
    validateTaskInput({ completed: false }, { partial: true, categoryIds: categories }),
    { completed: false },
  );
});

function assertInvalid(value, partial, field, message) {
  assert.throws(
    () => validateTaskInput(value, { partial, categoryIds: categories }),
    (error) =>
      error instanceof ApiError &&
      error.status === 400 &&
      error.code === 'VALIDATION_ERROR' &&
      message.test(field ? error.details?.[field] : error.message),
  );
}

test('validateTaskInput отклоняет не-объект, массив и null', () => {
  for (const value of [null, [], 'задача', 42, new Date(0)]) {
    assertInvalid(value, false, null, /JSON-объект/);
  }
});

test('validateTaskInput сообщает обязательные и неизвестные поля POST', () => {
  assert.throws(
    () => validateTaskInput({ extra: 1 }, { categoryIds: categories }),
    (error) =>
      error instanceof ApiError &&
      error.code === 'VALIDATION_ERROR' &&
      ['title', 'priority', 'categoryId'].every((name) =>
        /обязательно/.test(error.details[name]),
      ) &&
      /Неизвестное/.test(error.details.extra),
  );
});

test('validateTaskInput отклоняет пустой PATCH и несуществующую категорию', () => {
  assertInvalid({}, true, 'body', /хотя бы одно/);
  assertInvalid({ categoryId: 99 }, true, 'categoryId', /не найдена/);
});

test('validateTaskInput проверяет границы title, priority, completed и categoryId', () => {
  for (const title of ['x', 'x'.repeat(100)]) {
    assert.deepEqual(validateTaskInput({ title }, { partial: true, categoryIds: categories }), {
      title,
    });
  }
  for (const title of ['', '  ', 'x'.repeat(101), 42]) {
    assertInvalid({ title }, true, 'title', /Длина|строкой/);
  }
  for (const priority of ['urgent', 1]) {
    assertInvalid({ priority }, true, 'priority', /low, medium или high/);
  }
  assertInvalid({ completed: 'false' }, true, 'completed', /boolean/);
  for (const categoryId of [0, 2147483648, '1']) {
    assertInvalid({ categoryId }, true, 'categoryId', /integer PostgreSQL/);
  }
});
