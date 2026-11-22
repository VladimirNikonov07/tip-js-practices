
const ALLOWED_PRIORITIES = new Set(["low", "medium", "high"]);

function isValidId(id) {
  return Number.isSafeInteger(id) && id > 0;
}

function normalizeTitle(title) {
  if (typeof title !== "string") {
    return null;
  }

  const normalized = title.trim();

  if (normalized.length === 0 || normalized.length > 100) {
    return null;
  }

  return normalized;
}

function isValidPriority(priority) {
  return ALLOWED_PRIORITIES.has(priority);
}

// Создание одной задачи.
export function createTask(id, title, priority = "medium") {
  if (!isValidId(id)) {
    return { ok: false, error: "ID должен быть положительным целым числом." };
  }

  const normalizedTitle = normalizeTitle(title);

  if (normalizedTitle === null) {
    return { ok: false, error: "Название должно содержать от 1 до 100 символов." };
  }

  if (!isValidPriority(priority)) {
    return { ok: false, error: "Указан недопустимый приоритет." };
  }

  return {
    ok: true,
    task: {
      id,
      title: normalizedTitle,
      completed: false,
      priority,
    },
  };
}

// Поиск задачи по ID.
export function findTaskById(tasks, id) {
  if (!Array.isArray(tasks)) {
    return null;
  }

  return tasks.find((task) => task.id === id) ?? null;
}

// Получение невыполненных задач.
export function getPendingTasks(tasks) {
  if (!Array.isArray(tasks)) {
    return [];
  }

  return tasks.filter((task) => task.completed === false);
}

// Получение названий всех задач.
export function getTaskTitles(tasks) {
  if (!Array.isArray(tasks)) {
    return [];
  }

  return tasks.map((task) => task.title);
}

// Получение статистики задач.
export function getTaskStats(tasks) {
  if (!Array.isArray(tasks)) {
    return {
      total: 0,
      completed: 0,
      pending: 0,
      progress: 0,
    };
  }

  const total = tasks.length;
  const completed = tasks.filter((task) => task.completed === true).length;
  const pending = total - completed;
  const progress = total === 0 ? 0 : (completed / total) * 100;

  return {
    total,
    completed,
    pending,
    progress,
  };
}

// Добавление новой задачи.
export function addTask(tasks, id, title, priority = "medium") {
  if (!Array.isArray(tasks)) {
    return { ok: false, error: "Некорректный список задач." };
  }

  if (!isValidId(id)) {
    return { ok: false, error: "ID должен быть положительным целым числом." };
  }

  if (findTaskById(tasks, id)) {
    return { ok: false, error: "Задача с таким ID уже существует." };
  }

  const result = createTask(id, title, priority);

  if (!result.ok) {
    return result;
  }

  return {
    ok: true,
    tasks: [...tasks, result.task],
  };
}

// Изменение статуса задачи.
export function setTaskCompleted(tasks, id, completed) {
  if (!Array.isArray(tasks)) {
    return { ok: false, error: "Некорректный список задач." };
  }

  if (!isValidId(id)) {
    return { ok: false, error: "Некорректный ID задачи." };
  }

  if (typeof completed !== "boolean") {
    return { ok: false, error: "Статус должен быть логическим значением." };
  }

  if (!findTaskById(tasks, id)) {
    return { ok: false, error: "Задача не найдена." };
  }

  return {
    ok: true,
    tasks: tasks.map((task) =>
      task.id === id
        ? { ...task, completed }
        : task
    ),
  };
}

// Изменение названия задачи.
export function renameTask(tasks, id, title) {
  if (!Array.isArray(tasks)) {
    return { ok: false, error: "Некорректный список задач." };
  }

  if (!isValidId(id)) {
    return { ok: false, error: "Некорректный ID задачи." };
  }

  if (!findTaskById(tasks, id)) {
    return { ok: false, error: "Задача не найдена." };
  }

  const normalizedTitle = normalizeTitle(title);

  if (normalizedTitle === null) {
    return { ok: false, error: "Название должно содержать от 1 до 100 символов." };
  }

  return {
    ok: true,
    tasks: tasks.map((task) =>
      task.id === id
        ? { ...task, title: normalizedTitle }
        : task
    ),
  };
}

// Удаление задачи.
export function removeTask(tasks, id) {
  if (!Array.isArray(tasks)) {
    return { ok: false, error: "Некорректный список задач." };
  }

  if (!isValidId(id)) {
    return { ok: false, error: "Некорректный ID задачи." };
  }

  if (!findTaskById(tasks, id)) {
    return { ok: false, error: "Задача не найдена." };
  }

  return {
    ok: true,
    tasks: tasks.filter((task) => task.id !== id),
  };
}

// Редактирование задачи: изменение названия и приоритета.
export function updateTask(tasks, id, title, priority) {
  if (!Array.isArray(tasks)) {
    return { ok: false, error: "Некорректный список задач." };
  }

  if (!isValidId(id)) {
    return { ok: false, error: "Некорректный ID задачи." };
  }

  const existingTask = findTaskById(tasks, id);

  if (!existingTask) {
    return { ok: false, error: "Задача для редактирования не найдена." };
  }

  const normalizedTitle = normalizeTitle(title);

  if (normalizedTitle === null) {
    return {
      ok: false,
      error: "Название должно содержать от 1 до 100 символов.",
    };
  }

  if (!isValidPriority(priority)) {
    return { ok: false, error: "Указан недопустимый приоритет." };
  }

  return {
    ok: true,
    tasks: tasks.map((task) =>
      task.id === id
        ? {
            ...task,
            title: normalizedTitle,
            priority,
          }
        : task
    ),
  };
}
