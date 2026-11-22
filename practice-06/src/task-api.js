import { ApiError } from "./api-client.js";

const ALLOWED_PRIORITIES = new Set(["low", "medium", "high"]);
const ALLOWED_FILTERS = new Set(["completed", "priority", "categoryId", "q"]);

function invalidResponse(message) {
  return new ApiError(message, { kind: "invalid-response" });
}

function isPositiveSafeInteger(value) {
  return Number.isSafeInteger(value) && value > 0;
}

function isPlainObject(value) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function validateId(id, label = "id") {
  if (!isPositiveSafeInteger(id)) {
    throw new TypeError(`${label} должен быть положительным безопасным целым числом.`);
  }
}

function readOptions(options = {}) {
  if (!isPlainObject(options)) throw new TypeError("options должен быть обычным объектом.");
  const { signal } = options;
  if (signal !== undefined && signal !== null && !(signal instanceof AbortSignal)) {
    throw new TypeError("signal должен быть экземпляром AbortSignal.");
  }
  return signal ? { signal } : {};
}

function validateUniqueIds(items, label) {
  const ids = new Set();
  for (const item of items) {
    if (ids.has(item.id)) throw invalidResponse(`${label}: обнаружен повторяющийся id ${item.id}.`);
    ids.add(item.id);
  }
}

function validateCollectionMeta(meta, length, label) {
  if (!isPlainObject(meta) || !Number.isSafeInteger(meta.total) || meta.total !== length) {
    throw invalidResponse(`${label}: meta.total должен совпадать с количеством элементов data.`);
  }
}

export function isTask(value) {
  return Boolean(
    value
    && typeof value === "object"
    && isPositiveSafeInteger(value.id)
    && typeof value.title === "string"
    && value.title.trim().length >= 1
    && value.title.trim().length <= 100
    && typeof value.completed === "boolean"
    && ALLOWED_PRIORITIES.has(value.priority)
    && isPositiveSafeInteger(value.categoryId),
  );
}

export function isCategory(value) {
  return Boolean(
    value
    && typeof value === "object"
    && isPositiveSafeInteger(value.id)
    && typeof value.name === "string"
    && value.name.trim().length >= 1
    && value.name.trim().length <= 100,
  );
}

function validateTaskPayload(payload, label = "Ответ задачи") {
  if (!isPlainObject(payload) || !isTask(payload.data)) {
    throw invalidResponse(`${label}: поле data не соответствует схеме задачи.`);
  }
  return payload.data;
}

function normalizeFilters(filters = {}) {
  if (!isPlainObject(filters)) throw new TypeError("Фильтры должны быть обычным объектом.");

  for (const key of Object.keys(filters)) {
    if (!ALLOWED_FILTERS.has(key)) throw new TypeError(`Неизвестный фильтр: ${key}.`);
  }

  const normalized = {};
  if (Object.hasOwn(filters, "completed")) {
    if (typeof filters.completed !== "boolean") {
      throw new TypeError("Фильтр completed должен иметь логическое значение.");
    }
    normalized.completed = filters.completed;
  }

  if (Object.hasOwn(filters, "priority")) {
    if (!ALLOWED_PRIORITIES.has(filters.priority)) {
      throw new TypeError("Фильтр priority должен быть low, medium или high.");
    }
    normalized.priority = filters.priority;
  }

  if (Object.hasOwn(filters, "categoryId")) {
    if (!isPositiveSafeInteger(filters.categoryId)) {
      throw new TypeError("Фильтр categoryId должен быть положительным целым числом.");
    }
    normalized.categoryId = filters.categoryId;
  }

  if (Object.hasOwn(filters, "q")) {
    if (typeof filters.q !== "string" || filters.q.trim().length > 100) {
      throw new TypeError("Фильтр q должен быть строкой длиной не более 100 символов.");
    }
    normalized.q = filters.q.trim();
  }

  return normalized;
}

// Предметный слой знает маршруты задач, но не знает о DOM и пользовательских сообщениях.
export function createTaskApi(client) {
  if (!client || typeof client.requestJson !== "function") {
    throw new TypeError("createTaskApi ожидает клиент с методом requestJson.");
  }

  async function getTasks(filters = {}, options = {}) {
    const query = normalizeFilters(filters);
    const requestOptions = readOptions(options);
    const payload = await client.requestJson("/tasks", { query, ...requestOptions });

    if (!isPlainObject(payload) || !Array.isArray(payload.data)) {
      throw invalidResponse("Список задач должен содержать массив data.");
    }
    if (!payload.data.every(isTask)) {
      throw invalidResponse("Одна или несколько задач не соответствуют схеме.");
    }
    validateUniqueIds(payload.data, "Список задач");
    validateCollectionMeta(payload.meta, payload.data.length, "Список задач");

    return { tasks: payload.data, meta: payload.meta };
  }

  async function getTaskById(id, options = {}) {
    validateId(id);
    const payload = await client.requestJson(`/tasks/${id}`, readOptions(options));
    return validateTaskPayload(payload, "Ответ getTaskById");
  }

  async function getCategories(options = {}) {
    const payload = await client.requestJson("/categories", readOptions(options));
    if (!isPlainObject(payload) || !Array.isArray(payload.data) || !payload.data.every(isCategory)) {
      throw invalidResponse("Список категорий не соответствует схеме.");
    }
    validateUniqueIds(payload.data, "Список категорий");
    validateCollectionMeta(payload.meta, payload.data.length, "Список категорий");
    return payload.data;
  }

  async function loadInitialData(filters = {}, options = {}) {
    const [taskResult, categories] = await Promise.all([
      getTasks(filters, options),
      getCategories(options),
    ]);
    return {
      tasks: taskResult.tasks,
      categories,
      meta: taskResult.meta,
    };
  }

  async function createTask(draft, options = {}) {
    const payload = await client.requestJson("/tasks", {
      method: "POST",
      body: draft,
      ...readOptions(options),
    });
    return validateTaskPayload(payload, "Ответ createTask");
  }

  async function updateTask(id, changes, options = {}) {
    validateId(id);
    const payload = await client.requestJson(`/tasks/${id}`, {
      method: "PATCH",
      body: changes,
      ...readOptions(options),
    });
    return validateTaskPayload(payload, "Ответ updateTask");
  }

  async function setTaskCompleted(id, completed, options = {}) {
    validateId(id);
    if (typeof completed !== "boolean") {
      throw new TypeError("completed должен иметь логическое значение.");
    }
    return updateTask(id, { completed }, options);
  }

  async function deleteTask(id, options = {}) {
    validateId(id);
    const result = await client.requestJson(`/tasks/${id}`, {
      method: "DELETE",
      ...readOptions(options),
    });
    if (result !== null) {
      throw invalidResponse("DELETE /tasks/:id должен завершаться ответом 204 без тела.");
    }
    return null;
  }

  async function resetDemoData(options = {}) {
    const payload = await client.requestJson("/debug/reset", {
      method: "POST",
      ...readOptions(options),
    });
    if (
      !isPlainObject(payload)
      || !isPlainObject(payload.data)
      || payload.data.reset !== true
      || !Number.isSafeInteger(payload.data.total)
      || payload.data.total < 0
    ) {
      throw invalidResponse("Ответ resetDemoData не подтверждает восстановление набора.");
    }
    return payload.data;
  }

  return {
    getTasks,
    getTaskById,
    getCategories,
    loadInitialData,
    createTask,
    updateTask,
    setTaskCompleted,
    deleteTask,
    resetDemoData,
  };
}
