const ALLOWED_PRIORITIES = new Set(["low", "medium", "high"]);

// Проверяет значения формы независимо от DOM и не изменяет входные данные.
// categoryId допускает число из модели или строку из HTML select.
export function validateTaskDraft(draft, categories) {
  const source = draft && typeof draft === "object" && !Array.isArray(draft) ? draft : {};
  const availableCategories = Array.isArray(categories) ? categories : [];
  const errors = {};

  const title = typeof source.title === "string" ? source.title.trim() : "";
  if (title.length < 1 || title.length > 100) {
    errors.title = "Название должно содержать от 1 до 100 символов после удаления пробелов по краям.";
  }

  const priority = source.priority;
  if (typeof priority !== "string" || !ALLOWED_PRIORITIES.has(priority)) {
    errors.priority = "Выберите один из доступных приоритетов: низкий, средний или высокий.";
  }

  const categoryId = typeof source.categoryId === "string" && source.categoryId.trim() !== ""
    ? Number(source.categoryId)
    : source.categoryId;
  const validCategoryId = Number.isSafeInteger(categoryId)
    && categoryId > 0
    && availableCategories.some((category) => category?.id === categoryId);
  if (!validCategoryId) {
    errors.categoryId = "Выберите существующую категорию.";
  }

  const valid = Object.keys(errors).length === 0;
  return {
    valid,
    value: { title, priority, categoryId },
    errors,
  };
}
