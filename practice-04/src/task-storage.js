
// Проверка полной структуры списка задач.
export function isValidTaskList(value) {
  if (!Array.isArray(value)) {
    return false;
  }

  const ids = new Set();
  const allowedPriorities = ["low", "medium", "high"];

  for (const task of value) {
    if (!task || typeof task !== "object" || Array.isArray(task)) {
      return false;
    }

    if (
      !Number.isSafeInteger(task.id) ||
      task.id <= 0 ||
      ids.has(task.id)
    ) {
      return false;
    }

    if (
      typeof task.title !== "string" ||
      task.title.trim().length === 0 ||
      task.title.length > 100 ||
      task.title.trim() !== task.title
    ) {
      return false;
    }

    if (typeof task.completed !== "boolean") {
      return false;
    }

    if (!allowedPriorities.includes(task.priority)) {
      return false;
    }

    ids.add(task.id);
  }

  return true;
}

// Загрузка задач из localStorage.
export function loadTasks(storage, key, fallbackTasks) {
  const fallback = fallbackTasks.map((task) => ({ ...task }));

  try {
    const raw = storage.getItem(key);

    if (raw === null) {
      return {
        ok: true,
        source: "initial",
        tasks: fallback,
      };
    }

    const parsed = JSON.parse(raw);

    if (
      !parsed ||
      parsed.version !== 1 ||
      !isValidTaskList(parsed.tasks)
    ) {
      throw new Error("Сохранённые данные имеют неправильную структуру.");
    }

    return {
      ok: true,
      source: "storage",
      tasks: parsed.tasks.map((task) => ({ ...task })),
    };
  } catch (error) {
    return {
      ok: false,
      source: "fallback",
      tasks: fallback,
      error: `Не удалось загрузить данные: ${error.message}`,
    };
  }
}

// Сохранение задач в localStorage.
export function saveTasks(storage, key, tasks) {
  if (!isValidTaskList(tasks)) {
    return {
      ok: false,
      error: "Невозможно сохранить некорректный список задач.",
    };
  }

  try {
    const data = {
      version: 1,
      tasks,
    };

    storage.setItem(key, JSON.stringify(data));

    return {
      ok: true,
    };
  } catch (error) {
    return {
      ok: false,
      error: `Не удалось сохранить данные: ${error.message}`,
    };
  }
}

// Удаление сохранённого набора задач.
export function removeSavedTasks(storage, key) {
  try {
    storage.removeItem(key);

    return {
      ok: true,
    };
  } catch (error) {
    return {
      ok: false,
      error: `Не удалось удалить сохранённые данные: ${error.message}`,
    };
  }
}
