
import { getTaskStats } from "./task-service.js";

// Создание карточки одной задачи.
export function createTaskElement(task) {
  const card = document.createElement("li");
  card.className = "task-card";
  card.dataset.taskId = String(task.id);

  // Название задачи.
  const title = document.createElement("h3");
  title.className = "task-title";
  title.textContent = task.title;

  // Статус задачи.
  const status = document.createElement("p");
  status.className = task.completed
    ? "task-status is-completed"
    : "task-status is-pending";

  status.textContent = task.completed
    ? "Выполнена"
    : "В работе";

  // Приоритет задачи.
  const priority = document.createElement("p");
  priority.className = `task-priority priority-${task.priority}`;

  const priorityLabels = {
    low: "Низкий приоритет",
    medium: "Средний приоритет",
    high: "Высокий приоритет",
  };

  priority.textContent = priorityLabels[task.priority] ?? "Неизвестный приоритет";

  // Контейнер кнопок.
  const actions = document.createElement("div");
  actions.className = "task-actions";

  // Вспомогательная функция создания кнопки.
  function createActionButton(action, label) {
    const button = document.createElement("button");

    button.type = "button";
    button.dataset.action = action;
    button.className = "button-secondary";

    const span = document.createElement("span");
    span.className = "action-label";
    span.textContent = label;

    button.append(span);

    return button;
  }

  // Кнопка изменения статуса.
  const toggleButton = createActionButton(
    "toggle",
    task.completed ? "Вернуть в работу" : "Выполнить",
  );

  // Кнопка редактирования.
  const editButton = createActionButton(
    "edit",
    "Изменить",
  );

  // Кнопка удаления.
  const deleteButton = createActionButton(
    "delete",
    "Удалить",
  );

  actions.append(toggleButton, editButton, deleteButton);

  card.append(title, status, priority, actions);

  return card;
}

// Отрисовка списка задач.
export function renderTaskList(listElement, tasks) {
  const fragment = document.createDocumentFragment();

  for (const task of tasks) {
    fragment.append(createTaskElement(task));
  }

  // Заменяем старое содержимое, а не добавляем повторно.
  listElement.replaceChildren(fragment);
}

// Отрисовка статистики задач.
export function renderSummary(summaryElement, tasks, visibleCount) {
  const stats = getTaskStats(tasks);

  const values = {
    total: stats.total,
    completed: stats.completed,
    pending: stats.pending,
    progress: `${stats.progress.toFixed(1)}%`,
    visible: visibleCount,
  };

  for (const [name, value] of Object.entries(values)) {
    const element = summaryElement.querySelector(
      `[data-stat="${name}"]`,
    );

    if (element) {
      element.textContent = String(value);
    }
  }
}

// Отображение сообщения, если список пуст.
export function renderEmptyState(messageElement, total, visibleCount) {
  if (visibleCount > 0) {
    messageElement.hidden = true;
    messageElement.textContent = "";
    return;
  }

  messageElement.hidden = false;

  if (total === 0) {
    messageElement.textContent =
      "Список задач пуст. Добавьте первую задачу.";
  } else {
    messageElement.textContent =
      "По выбранному фильтру задач нет.";
  }
}
