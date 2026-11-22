
import { demoTasks, variantTasks, variantNumber } from "./data.js";

import {
  addTask,
  findTaskById,
  removeTask,
  setTaskCompleted,
  updateTask,
} from "./task-service.js";

import { getVisibleTasks } from "./task-selectors.js";

import {
  renderEmptyState,
  renderSummary,
  renderTaskList,
} from "./task-view.js";

import { validateTaskDraft } from "./form-validation.js";

import {
  loadTasks,
  removeSavedTasks,
  saveTasks,
} from "./task-storage.js";

// Элементы страницы.
const elements = {
  list: document.querySelector("#task-list"),
  filters: document.querySelector("#task-filters"),
  summary: document.querySelector("#task-summary"),
  empty: document.querySelector("#empty-message"),
  message: document.querySelector("#operation-message"),
  datasetLabel: document.querySelector("#dataset-label"),
  storageStatus: document.querySelector("#storage-status"),
  form: document.querySelector("#task-form"),
  formHeading: document.querySelector("#form-heading"),
  formMode: document.querySelector("#form-mode"),
  formMessage: document.querySelector("#form-message"),
  idInput: document.querySelector("#task-id"),
  titleInput: document.querySelector("#task-title"),
  priorityInput: document.querySelector("#task-priority"),
  submitButton: document.querySelector("#form-submit"),
  cancelButton: document.querySelector("#cancel-edit"),
  resetButton: document.querySelector("#reset-data"),
};

// Определяем набор задач и ключ хранилища.
const params = new URLSearchParams(window.location.search);
const isVariant = params.get("dataset") === "variant";
const isCheckRun = params.get("mode") === "check";

const initialTasks = isVariant ? variantTasks : demoTasks;
const datasetName = isVariant ? "variant" : "demo";

const storageKey = isCheckRun
  ? `tip-js-practice-04:checks:${datasetName}`
  : `tip-js-practice-04:${datasetName}`;

// Загружаем задачи.
let loaded;

try {
  loaded = loadTasks(
    window.localStorage,
    storageKey,
    initialTasks,
  );
} catch (error) {
  loaded = {
    ok: false,
    source: "fallback",
    tasks: initialTasks.map((task) => ({ ...task })),
    error: `Ошибка загрузки хранилища: ${error.message}`,
  };

  console.error(error);
}

let currentTasks = loaded.tasks;
let currentFilter = "all";
let editingId = null;

// Показываем название набора.
elements.datasetLabel.textContent = isVariant
  ? `Индивидуальный вариант: ${variantNumber ?? "не указан"}`
  : "Общий контрольный набор";

// Показываем состояние хранилища.
if (loaded.source === "storage") {
  elements.storageStatus.textContent =
    "Данные восстановлены из localStorage.";
} else if (loaded.ok) {
  elements.storageStatus.textContent =
    "Используется исходный набор; сохранённых данных пока нет.";
} else {
  elements.storageStatus.textContent = loaded.error;
  elements.storageStatus.classList.add("is-warning");
}

// Отрисовка приложения.
function renderApp() {
  const visibleTasks = getVisibleTasks(
    currentTasks,
    currentFilter,
  );

  // Отрисовываем карточки.
  renderTaskList(
    elements.list,
    visibleTasks,
  );

  // Отрисовываем статистику.
  renderSummary(
    elements.summary,
    currentTasks,
    visibleTasks.length,
  );

  // Показываем сообщение при отсутствии задач.
  renderEmptyState(
    elements.empty,
    currentTasks.length,
    visibleTasks.length,
  );

  // Обновляем активный фильтр.
  const filterButtons = elements.filters.querySelectorAll(
    "button[data-filter]",
  );

  for (const button of filterButtons) {
    const isActive = button.dataset.filter === currentFilter;

    button.classList.toggle("is-active", isActive);
    button.setAttribute("aria-pressed", String(isActive));
  }
}

// Очистка ошибки отдельного поля.
function clearFieldError(name) {
  const input = elements.form.elements.namedItem(name);

  const message = elements.form.querySelector(
    `[data-error-for="${name}"]`,
  );

  if (
    input instanceof HTMLInputElement ||
    input instanceof HTMLSelectElement
  ) {
    input.setCustomValidity("");
    input.removeAttribute("aria-invalid");
  }

  if (message) {
    message.textContent = "";
  }
}

// Очистка всех ошибок формы.
function clearFormErrors() {
  for (const name of ["id", "title", "priority"]) {
    clearFieldError(name);
  }

  elements.formMessage.textContent = "";
}

// Отображение ошибок формы.
function showFormErrors(errors) {
  clearFormErrors();

  for (const [name, text] of Object.entries(errors)) {
    const input = elements.form.elements.namedItem(name);

    const message = elements.form.querySelector(
      `[data-error-for="${name}"]`,
    );

    if (
      input instanceof HTMLInputElement ||
      input instanceof HTMLSelectElement
    ) {
      input.setCustomValidity(text);
      input.setAttribute("aria-invalid", "true");
    }

    if (message) {
      message.textContent = text;
    }
  }

  elements.form.reportValidity();
}

// Переключение режима создания и редактирования.
function setFormMode(id = null) {
  clearFormErrors();
  elements.formMessage.textContent = "";

  // Режим создания.
  if (id === null) {
    editingId = null;

    elements.form.reset();

    elements.idInput.disabled = false;

    elements.formHeading.textContent = "Добавление задачи";
    elements.formMode.textContent =
      "Режим создания новой задачи.";

    elements.submitButton.textContent = "Добавить задачу";
    elements.cancelButton.hidden = true;

    elements.idInput.focus();

    return true;
  }

  // Ищем задачу для редактирования.
  const task = findTaskById(currentTasks, id);

  if (!task) {
    elements.formMessage.textContent =
      "Не удалось найти задачу для редактирования.";

    return false;
  }

  editingId = id;

  // Заполняем поля формы.
  elements.idInput.value = String(task.id);
  elements.titleInput.value = task.title;
  elements.priorityInput.value = task.priority;

  // ID нельзя изменять при редактировании.
  elements.idInput.disabled = true;

  elements.formHeading.textContent = "Редактирование задачи";

  elements.formMode.textContent =
    `Редактируется задача №${task.id}.`;

  elements.submitButton.textContent = "Сохранить изменения";

  elements.cancelButton.hidden = false;

  elements.titleInput.focus();

  return true;
}

// Сохранение текущего списка.
function persistCurrentTasks(successMessage) {
  let saved;

  try {
    saved = saveTasks(
      window.localStorage,
      storageKey,
      currentTasks,
    );
  } catch (error) {
    saved = {
      ok: false,
      error: `Ошибка сохранения: ${error.message}`,
    };
  }

  elements.storageStatus.classList.toggle(
    "is-warning",
    !saved.ok,
  );

  elements.storageStatus.textContent = saved.ok
    ? "Изменения сохранены в localStorage."
    : saved.error;

  elements.message.textContent = saved.ok
    ? successMessage
    : `${successMessage} ${saved.error}`;

  renderApp();

  return saved;
}

// Восстановление фокуса после изменения карточки.
function restoreTaskFocus(id, action) {
  const actionButton = elements.list.querySelector(
    `[data-task-id="${id}"] button[data-action="${action}"]`,
  );

  const filterButton = elements.filters.querySelector(
    `[data-filter="${currentFilter}"]`,
  );

  (actionButton ?? filterButton)?.focus();
}

// Обработка отправки формы.
function handleFormSubmit(event) {
  event.preventDefault();

  // Получаем значения формы.
  const formData = new FormData(elements.form);

  const draft = {
    id: formData.get("id"),
    title: formData.get("title"),
    priority: formData.get("priority"),
  };

  // Проверяем введённые данные.
  const validation = validateTaskDraft(
    draft,
    currentTasks,
    editingId,
  );

  if (!validation.ok) {
    showFormErrors(validation.errors);
    return;
  }

  const { id, title, priority } = validation.value;

  let result;

  // Создание новой задачи.
  if (editingId === null) {
    result = addTask(
      currentTasks,
      id,
      title,
      priority,
    );
  } else {
    // Редактирование существующей задачи.
    result = updateTask(
      currentTasks,
      editingId,
      title,
      priority,
    );
  }

  // Проверяем результат сервисной операции.
  if (!result.ok) {
    elements.formMessage.textContent = result.error;
    return;
  }

  // Обновляем данные только после успешной операции.
  currentTasks = result.tasks;

  const successMessage = editingId === null
    ? "Задача успешно добавлена."
    : "Задача успешно изменена.";

  // Возвращаем форму к созданию.
  setFormMode();

  // Сохраняем изменения.
  persistCurrentTasks(successMessage);
}

// Обработка кнопок внутри карточек.
function handleTaskListClick(event) {
  const button = event.target.closest("button[data-action]");

  if (!button || !elements.list.contains(button)) {
    return;
  }

  const card = button.closest("[data-task-id]");

  if (!card) {
    return;
  }

  const id = Number(card.dataset.taskId);
  const action = button.dataset.action;

  if (!Number.isSafeInteger(id) || id <= 0) {
    elements.message.textContent = "Некорректный ID задачи.";
    return;
  }

  const task = findTaskById(currentTasks, id);

  if (!task) {
    elements.message.textContent = "Задача не найдена.";
    return;
  }

  // Редактирование задачи.
  if (action === "edit") {
    setFormMode(id);
    return;
  }

  let result;

  // Изменение статуса.
  if (action === "toggle") {
    result = setTaskCompleted(
      currentTasks,
      id,
      !task.completed,
    );
  } else if (action === "delete") {
    // Удаление задачи.
    result = removeTask(
      currentTasks,
      id,
    );
  } else {
    return;
  }

  if (!result.ok) {
    elements.message.textContent = result.error;
    return;
  }

  currentTasks = result.tasks;

  // Если удаляем редактируемую задачу,
  // возвращаем форму в режим создания.
  if (action === "delete" && editingId === id) {
    setFormMode();
  }

  const successMessage = action === "toggle"
    ? "Статус задачи изменён."
    : "Задача удалена.";

  persistCurrentTasks(successMessage);

  // Возвращаем фокус после перерисовки.
  restoreTaskFocus(id, action);
}

// Обработка фильтров.
function handleFilterClick(event) {
  const button = event.target.closest("button[data-filter]");

  if (!button || !elements.filters.contains(button)) {
    return;
  }

  const filter = button.dataset.filter;

  const allowedFilters = ["all", "pending", "completed"];

  if (!allowedFilters.includes(filter)) {
    return;
  }

  currentFilter = filter;

  renderApp();
}

// Сброс сохранённых данных.
function handleResetClick() {
  let removed;

  try {
    removed = removeSavedTasks(
      window.localStorage,
      storageKey,
    );
  } catch (error) {
    removed = {
      ok: false,
      error: `Ошибка сброса: ${error.message}`,
    };
  }

  if (!removed.ok) {
    elements.storageStatus.classList.add("is-warning");
    elements.storageStatus.textContent = removed.error;
    elements.message.textContent = removed.error;
    return;
  }

  // Восстанавливаем исходные задачи.
  currentTasks = initialTasks.map((task) => ({ ...task }));

  // Сбрасываем фильтр.
  currentFilter = "all";

  // Выходим из режима редактирования.
  setFormMode();

  // Обновляем интерфейс.
  elements.storageStatus.classList.remove("is-warning");
  elements.storageStatus.textContent =
    "Сохранённые данные удалены. Используется исходный набор.";

  elements.message.textContent =
    "Данные успешно сброшены.";

  // Важно: после сброса НЕ вызываем saveTasks.
  renderApp();
}

// Подключаем обработчики событий.
elements.form.addEventListener(
  "submit",
  handleFormSubmit,
);

// Очищаем ошибку поля после изменения значения.
elements.form.addEventListener("input", (event) => {
  if (
    event.target instanceof HTMLInputElement ||
    event.target instanceof HTMLSelectElement
  ) {
    clearFieldError(event.target.name);
  }
});

// Обработка действий карточек.
elements.list.addEventListener(
  "click",
  handleTaskListClick,
);

// Обработка фильтров.
elements.filters.addEventListener(
  "click",
  handleFilterClick,
);

// Отмена редактирования.
elements.cancelButton.addEventListener("click", () => {
  setFormMode();
});

// Сброс данных.
elements.resetButton.addEventListener(
  "click",
  handleResetClick,
);

// Первоначальный запуск приложения.
try {
  setFormMode();
  renderApp();
} catch (error) {
  elements.message.textContent =
    `Ошибка запуска: ${error.message}`;

  console.error(error);
}
