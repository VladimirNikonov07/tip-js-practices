const priorities = new Set(["low", "medium", "high"]);

export function validateTaskDraft(draft, tasks, editingId = null) {
  const errors = {};
  const title = typeof draft?.title === "string" ? draft.title.trim() : "";
  if (title.length < 1 || title.length > 100) {
    errors.title = "Введите название длиной от 1 до 100 символов.";
  }

  const rawId = editingId ?? draft?.id;
  const id = typeof rawId === "string" && /^\d+$/.test(rawId.trim())
    ? Number(rawId) : rawId;
  const priority = draft?.priority;
  if (!Number.isSafeInteger(id) || id <= 0) {
    errors.id = "Введите положительное целое число.";
  } else if (tasks.some(task => task.id === id) !== (editingId !== null)) {
    errors.id = editingId === null ? "Этот идентификатор уже занят." : "Задача отсутствует.";
  }
  if (!priorities.has(priority)) errors.priority = "Выберите приоритет из списка.";
  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, value: { id, title, priority } };
}
