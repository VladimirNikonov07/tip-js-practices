export const STORAGE_VERSION = 1;
const priorities = new Set(["low", "medium", "high"]);

export function isValidTaskList(tasks) {
  if (!Array.isArray(tasks)) return false;
  const ids = new Set();
  return tasks.every(task => {
    if (!task || !Number.isSafeInteger(task.id) || task.id < 1 || ids.has(task.id)) return false;
    ids.add(task.id);
    return typeof task.title === "string" && task.title.trim().length >= 1
      && task.title.trim().length <= 100 && typeof task.completed === "boolean"
      && priorities.has(task.priority);
  });
}

export function saveTasks(storage, key, tasks) {
  if (!isValidTaskList(tasks)) return { ok: false, error: "Некорректный список задач." };
  try {
    const json = JSON.stringify({ version: STORAGE_VERSION, tasks });
    storage.setItem(key, json);
    return { ok: true };
  } catch {
    return { ok: false, error: "Не удалось сохранить данные в браузере." };
  }
}

export function loadTasks(storage, key, fallbackTasks) {
  const initial = () => fallbackTasks.map(task => ({ ...task }));
  try {
    const json = storage.getItem(key);
    if (json === null) return { ok: true, source: "initial", tasks: initial() };
    const record = JSON.parse(json);
    if (record?.version !== STORAGE_VERSION || !isValidTaskList(record.tasks)) {
      throw new Error("Неверная версия или структура записи.");
    }
    return { ok: true, source: "storage", tasks: record.tasks };
  } catch {
    return { ok: false, source: "fallback", tasks: initial(), error: "Не удалось прочитать сохранённый список." };
  }
}

export function removeSavedTasks(storage, key) {
  try {
    storage.removeItem(key);
    return { ok: true };
  } catch {
    return { ok: false, error: "Не удалось удалить сохранённые данные." };
  }
}
