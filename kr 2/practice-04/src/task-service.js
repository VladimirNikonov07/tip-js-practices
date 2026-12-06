const priorities = new Set(["low", "medium", "high"]);
const fail = error => ({ ok: false, error });
const validId = id => Number.isSafeInteger(id) && id > 0;

export function createTask(id, title, priority = "medium") {
  if (!validId(id)) return fail("Некорректный идентификатор.");
  const text = typeof title === "string" ? title.trim() : "";
  if (!text || text.length > 100) return fail("Название должно содержать от 1 до 100 символов.");
  if (!priorities.has(priority)) return fail("Неизвестный приоритет.");
  return { ok: true, task: { id, title: text, completed: false, priority } };
}

export function findTaskById(tasks, id) {
  return tasks.find(task => task.id === id);
}

export function getPendingTasks(tasks) {
  return tasks.filter(task => task.completed === false);
}

export function getTaskTitles(tasks) {
  return tasks.map(task => task.title);
}

export function getTaskStats(tasks) {
  const total = tasks.length;
  const completed = tasks.filter(task => task.completed).length;
  return { total, completed, pending: total - completed,
    progress: total ? 100 * completed / total : 0 };
}

export function addTask(tasks, id, title, priority = "medium") {
  if (findTaskById(tasks, id)) return fail("Этот идентификатор уже занят.");
  const result = createTask(id, title, priority);
  return result.ok ? { ok: true, tasks: [...tasks, result.task] } : result;
}

function changeTask(tasks, id, changes) {
  if (!validId(id) || !findTaskById(tasks, id)) return fail("Задача не найдена.");
  return { ok: true, tasks: tasks.map(task => task.id === id ? { ...task, ...changes } : task) };
}

export function setTaskCompleted(tasks, id, completed) {
  if (typeof completed !== "boolean") return fail("Некорректный статус.");
  return changeTask(tasks, id, { completed });
}

export function updateTask(tasks, id, title, priority) {
  const result = createTask(id, title, priority);
  if (!result.ok || !priorities.has(priority)) return fail("Проверьте название и приоритет.");
  return changeTask(tasks, id, { title: result.task.title, priority });
}

export function renameTask(tasks, id, title) {
  const task = findTaskById(tasks, id);
  return task ? updateTask(tasks, id, title, task.priority) : fail("Задача не найдена.");
}

export function removeTask(tasks, id) {
  if (!validId(id) || !findTaskById(tasks, id)) return fail("Задача не найдена.");
  return { ok: true, tasks: tasks.filter(task => task.id !== id) };
}
