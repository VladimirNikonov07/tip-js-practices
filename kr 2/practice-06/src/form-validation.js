export function validateTaskDraft(draft, categories) {
  const title = typeof draft?.title === "string" ? draft.title.trim() : "";
  const priority = draft?.priority;
  const raw = draft?.categoryId;
  const categoryId = typeof raw === "string" && /^\d+$/.test(raw) ? Number(raw) : raw;
  const errors = {};
  if (!title || title.length > 100) errors.title = "Введите от 1 до 100 символов.";
  if (!["low", "medium", "high"].includes(priority)) errors.priority = "Выберите приоритет.";
  if (!categories.some(item => item.id === categoryId)) errors.categoryId = "Выберите категорию.";
  return { valid: Object.keys(errors).length === 0, value: { title, priority, categoryId }, errors };
}
