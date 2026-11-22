
const ALLOWED_PRIORITIES = new Set(["low", "medium", "high"]);

// Чистая проверка данных формы.
export function validateTaskDraft(draft, tasks, editingId = null) {
  const errors = {};

  // Проверка и преобразование ID.
  let id;

  if (editingId !== null) {
    // В режиме редактирования используем editingId.
    id = editingId;

    if (
      !Number.isSafeInteger(id) ||
      id <= 0 ||
      !tasks.some((task) => task.id === id)
    ) {
      errors.id = "Задача для редактирования не найдена.";
    }
  } else {
    // В режиме создания проверяем ID из формы.
    const rawId = draft?.id;

    if (
      rawId === "" ||
      rawId === null ||
      rawId === undefined ||
      (typeof rawId === "string" && rawId.trim() === "")
    ) {
      errors.id = "Введите идентификатор задачи.";
    } else {
      id = Number(rawId);

      if (!Number.isSafeInteger(id) || id <= 0) {
        errors.id = "ID должен быть положительным целым числом.";
      } else if (tasks.some((task) => task.id === id)) {
        errors.id = "Задача с таким ID уже существует.";
      }
    }
  }

  // Проверка названия.
  let title;

  if (typeof draft?.title !== "string") {
    errors.title = "Название должно быть строкой.";
  } else {
    title = draft.title.trim();

    if (title.length === 0) {
      errors.title = "Введите название задачи.";
    } else if (title.length > 100) {
      errors.title = "Название не должно превышать 100 символов.";
    }
  }

  // Проверка приоритета.
  const priority = draft?.priority;

  if (!ALLOWED_PRIORITIES.has(priority)) {
    errors.priority = "Выберите допустимый приоритет.";
  }

  // Если есть ошибки, возвращаем их.
  if (Object.keys(errors).length > 0) {
    return {
      ok: false,
      errors,
    };
  }

  // Если всё правильно, возвращаем нормализованные данные.
  return {
    ok: true,
    value: {
      id,
      title,
      priority,
    },
  };
}
