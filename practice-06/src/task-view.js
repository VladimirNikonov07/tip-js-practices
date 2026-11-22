const PRIORITY_LABELS = Object.freeze({
  low: "Низкий",
  medium: "Средний",
  high: "Высокий",
});

function createActionButton(action, label, accessibleLabel) {
  const button = document.createElement("button");
  button.type = "button";
  button.dataset.action = action;
  button.setAttribute("aria-label", accessibleLabel);

  const span = document.createElement("span");
  span.className = "action-label";
  span.textContent = label;
  button.append(span);
  return button;
}

export function createTaskElement(task, category) {
  const item = document.createElement("li");
  item.className = "task-card";
  item.dataset.taskId = String(task.id);
  if (task.completed) item.classList.add("is-completed");

  const heading = document.createElement("h3");
  heading.className = "task-title";
  heading.textContent = task.title;

  const meta = document.createElement("div");
  meta.className = "task-meta";

  const status = document.createElement("span");
  status.className = "task-status";
  status.textContent = task.completed ? "Выполнена" : "В работе";

  const priority = document.createElement("span");
  priority.className = "task-priority";
  priority.textContent = `Приоритет: ${PRIORITY_LABELS[task.priority] ?? "Неизвестен"}`;

  const categoryName = document.createElement("span");
  categoryName.className = "task-category";
  categoryName.textContent = category?.name ?? `Категория № ${task.categoryId}`;

  meta.append(status, priority, categoryName);

  const actions = document.createElement("div");
  actions.className = "task-actions";
  const toggleLabel = task.completed ? "Вернуть в работу" : "Отметить выполненной";
  actions.append(
    createActionButton("toggle", toggleLabel, `${toggleLabel}: ${task.title}`),
    createActionButton("edit", "Изменить", `Изменить задачу: ${task.title}`),
    createActionButton("delete", "Удалить", `Удалить задачу: ${task.title}`),
  );

  item.append(heading, meta, actions);
  return item;
}

export function renderTaskList(list, tasks, categories) {
  if (!(list instanceof Element)) throw new TypeError("list должен быть DOM-элементом.");
  if (!Array.isArray(tasks) || !Array.isArray(categories)) {
    throw new TypeError("tasks и categories должны быть массивами.");
  }

  const categoriesById = new Map(categories.map((category) => [category.id, category]));
  const fragment = document.createDocumentFragment();
  for (const task of tasks) {
    fragment.append(createTaskElement(task, categoriesById.get(task.categoryId)));
  }
  list.replaceChildren(fragment);
}
