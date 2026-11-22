import { ApiError } from "./api-client.js";

const ALLOWED_PRIORITIES = new Set(["low", "medium", "high"]);
const ALLOWED_FILTERS = new Set(["completed", "priority", "categoryId", "q"]);

function invalidResponse(message, cause) {
  return new ApiError(message, {
    kind: "invalid-response",
    cause,
  });
}

function isPlainObject(value) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function isPositiveSafeInteger(value) {
  return Number.isSafeInteger(value) && value > 0;
}

function isNonNegativeSafeInteger(value) {
  return Number.isSafeInteger(value) && value >= 0;
}

function isTask(value) {
  return Boolean(
    value
    && typeof value === "object"
    && !Array.isArray(value)
    && isPositiveSafeInteger(value.id)
    && typeof value.title === "string"
    && value.title.trim().length >= 1
    && value.title.trim().length <= 100
    && typeof value.completed === "boolean"
    && ALLOWED_PRIORITIES.has(value.priority)
    && isPositiveSafeInteger(value.categoryId),
  );
}

function isCategory(value) {
  return Boolean(
    value
    && typeof value === "object"
    && !Array.isArray(value)
    && isPositiveSafeInteger(value.id)
    && typeof value.name === "string"
    && value.name.trim().length >= 1
    && value.name.trim().length <= 100,
  );
}

function normalizeFilters(filters = {}) {
  if (!isPlainObject(filters)) {
    throw new TypeError("Фильтры должны быть обычным объектом.");
  }

  const normalized = {};

  for (const [key, value] of Object.entries(filters)) {
    if (!ALLOWED_FILTERS.has(key)) {
      throw new TypeError(`Неизвестный фильтр: ${key}.`);
    }

    if (key === "completed") {
      if (typeof value !== "boolean") {
        throw new TypeError("Фильтр completed должен быть логическим значением.");
      }
      normalized.completed = value;
      continue;
    }

    if (key === "priority") {
      if (typeof value !== "string" || !ALLOWED_PRIORITIES.has(value)) {
        throw new TypeError("Фильтр priority должен быть low, medium или high.");
      }
      normalized.priority = value;
      continue;
    }

    if (key === "categoryId") {
      if (!isPositiveSafeInteger(value)) {
        throw new TypeError("Фильтр categoryId должен быть положительным целым числом.");
      }
      normalized.categoryId = value;
      continue;
    }

    if (key === "q") {
      if (typeof value !== "string") {
        throw new TypeError("Фильтр q должен быть строкой.");
      }
      const normalizedQuery = value.trim();
      if (normalizedQuery.length > 100) {
        throw new TypeError("Длина фильтра q не должна превышать 100 символов.");
      }
      normalized.q = normalizedQuery;
    }
  }

  return normalized;
}

function validateCollection(payload, itemValidator, label) {
  if (
    !isPlainObject(payload)
    || !Array.isArray(payload.data)
    || !isPlainObject(payload.meta)
    || !isNonNegativeSafeInteger(payload.meta.total)
    || payload.meta.total !== payload.data.length
  ) {
    throw invalidResponse(`Ответ списка ${label} не соответствует контракту data/meta.total.`);
  }

  if (!payload.data.every(itemValidator)) {
    throw invalidResponse(`Один или несколько элементов списка ${label} имеют неверную структуру.`);
  }

  const ids = payload.data.map((item) => item.id);
  if (new Set(ids).size !== ids.length) {
    throw invalidResponse(`Список ${label} содержит повторяющиеся id.`);
  }

  return payload.data;
}

// client — объект, созданный createApiClient.
// Контракт результата:
// getTasks(filters) -> Promise<{ tasks, meta }>
// getTaskById(id) -> Promise<task>
// getCategories() -> Promise<category[]>
// loadInitialData(filters) -> Promise<{ tasks, categories, meta }>
export function createTaskApi(client) {
  if (!client || typeof client.requestJson !== "function") {
    throw new TypeError("Для createTaskApi нужен client с методом requestJson().");
  }

  async function getTasks(filters = {}) {
    const query = normalizeFilters(filters);
    const payload = await client.requestJson("/tasks", { query });
    const tasks = validateCollection(payload, isTask, "задач");

    if (
      payload.meta.filters !== undefined
      && !isPlainObject(payload.meta.filters)
    ) {
      throw invalidResponse("Поле meta.filters должно быть объектом.");
    }

    return {
      tasks,
      meta: payload.meta,
    };
  }

  async function getTaskById(id) {
    if (!isPositiveSafeInteger(id)) {
      throw new TypeError("id задачи должен быть положительным безопасным целым числом.");
    }

    const payload = await client.requestJson(`/tasks/${id}`);
    if (!isPlainObject(payload) || !isTask(payload.data)) {
      throw invalidResponse("Ответ одной задачи не соответствует схеме.");
    }

    return payload.data;
  }

  async function getCategories() {
    const payload = await client.requestJson("/categories");
    return validateCollection(payload, isCategory, "категорий");
  }

  async function loadInitialData(filters = {}) {
    // Оба запроса запускаются до await: задачи и категории независимы.
    const tasksPromise = getTasks(filters);
    const categoriesPromise = getCategories();
    const [taskResult, categories] = await Promise.all([
      tasksPromise,
      categoriesPromise,
    ]);

    return {
      tasks: taskResult.tasks,
      categories,
      meta: taskResult.meta,
    };
  }

  return {
    getTasks,
    getTaskById,
    getCategories,
    loadInitialData,
  };
}
