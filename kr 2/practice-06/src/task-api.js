import { ApiError } from "./api-client.js";

const ALLOWED_PRIORITIES = new Set(["low", "medium", "high"]);
const ALLOWED_FILTERS = new Set(["completed", "priority", "categoryId", "q"]);

function invalidResponse(message) {
  return new ApiError(message, { kind: "invalid-response" });
}

function isPositiveSafeInteger(value) {
  return Number.isSafeInteger(value) && value > 0;
}

function isTask(value) {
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

function isCategory(value) {
  return Boolean(
    value
    && typeof value === "object"
    && isPositiveSafeInteger(value.id)
    && typeof value.name === "string"
    && value.name.trim().length >= 1
    && value.name.trim().length <= 100,
  );
}


function normalizeFilters(filters) {
  if (!filters || typeof filters !== "object" || Array.isArray(filters))
    throw new TypeError("Требуется объект фильтров.");
  const query = {};
  for (const [name, value] of Object.entries(filters)) {
    if (!ALLOWED_FILTERS.has(name)
        || (name === "completed" && typeof value !== "boolean")
        || (name === "priority" && !ALLOWED_PRIORITIES.has(value))
        || (name === "categoryId" && !isPositiveSafeInteger(value))
        || (name === "q" && (typeof value !== "string" || value.trim().length > 100)))
      throw new TypeError("Некорректный фильтр: " + name);
    const normalized = name === "q" ? value.trim() : value;
    if (normalized !== "") query[name] = normalized;
  }
  return query;
}

function collection(reply, valid) {
  const data = reply?.data;
  if (!Array.isArray(data) || !data.every(valid) || new Set(data.map(item => item.id)).size !== data.length
      || reply.meta?.total !== data.length) throw invalidResponse("Неверная коллекция в ответе.");
  return data;
}

function taskPath(id) {
  if (!isPositiveSafeInteger(id)) throw new TypeError("Некорректный id.");
  return "/tasks/" + id;
}

function taskFrom(reply) {
  if (!isTask(reply?.data)) throw invalidResponse("Неверная задача в ответе.");
  return reply.data;
}

export function createTaskApi(client) {
  if (typeof client?.requestJson !== "function") throw new TypeError("Требуется HTTP-клиент.");

  async function getTasks(filters = {}, options = {}) {
    const query = normalizeFilters(filters);
    const reply = await client.requestJson("/tasks", { ...options, query });
    return { tasks: collection(reply, isTask), meta: reply.meta };
  }

  async function getTaskById(id, options) {
    return taskFrom(await client.requestJson(taskPath(id), options));
  }

  async function getCategories(options) {
    return collection(await client.requestJson("/categories", options), isCategory);
  }

  async function loadInitialData(filters = {}, options) {
    const [list, categories] = await Promise.all([getTasks(filters, options), getCategories(options)]);
    return { ...list, categories };
  }

  async function createTask(draft, options) {
    return taskFrom(await client.requestJson("/tasks", { ...options, method: "POST", body: draft }));
  }
  async function updateTask(id, changes, options) {
    return taskFrom(await client.requestJson(taskPath(id), { ...options, method: "PATCH", body: changes }));
  }
  async function setTaskCompleted(id, completed, options) {
    if (typeof completed !== "boolean") throw new TypeError("Некорректный статус.");
    return updateTask(id, { completed }, options);
  }
  async function deleteTask(id, options) {
    const reply = await client.requestJson(taskPath(id), { ...options, method: "DELETE" });
    if (reply !== null) throw invalidResponse("Ожидался пустой ответ.");
    return null;
  }
  async function resetDemoData(options) {
    const reply = await client.requestJson("/debug/reset", { ...options, method: "POST" });
    if (reply?.data?.reset !== true) throw invalidResponse("Сброс не подтверждён.");
    return reply.data;
  }
  return { getTasks, getTaskById, getCategories, loadInitialData, createTask, updateTask,
    setTaskCompleted, deleteTask, resetDemoData };
}
