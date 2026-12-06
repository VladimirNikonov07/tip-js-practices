import { getTaskStats } from "./task-service.js";

const priorityLabels = { low: "Низкий", medium: "Средний", high: "Высокий" };

function element(tag, className, text) {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function createTaskElement(task) {
  const card = element("li", "task-card");
  card.dataset.taskId = String(task.id);
  card.classList.toggle("is-completed", task.completed);
  const meta = element("div", "task-meta");
  meta.append(element("span", "task-id", "№ " + task.id),
    element("span", "task-status", task.completed ? "Выполнена" : "В работе"),
    element("span", "task-priority", priorityLabels[task.priority]));
  const actions = element("div", "task-actions");
  for (const [action, label] of [
    ["toggle", task.completed ? "Вернуть в работу" : "Завершить"],
    ["edit", "Изменить"], ["delete", "Удалить"],
  ]) {
    const button = element("button", action === "delete" ? "button-danger" : "button-secondary");
    button.type = "button";
    button.dataset.action = action;
    button.append(element("span", "action-label", label));
    actions.append(button);
  }
  card.append(element("h3", "task-title", task.title), meta, actions);
  return card;
}

export function renderTaskList(list, tasks) {
  list.replaceChildren(...tasks.map(task => createTaskElement(task)));
}
export function renderSummary(summary, tasks, visible) {
  const stats = getTaskStats(tasks);
  const values = { ...stats, visible, progress: stats.progress.toFixed(1) + "%" };
  for (const node of summary.querySelectorAll("[data-stat]")) node.textContent = values[node.dataset.stat];
}
export function renderEmptyState(node, total, visible) {
  node.hidden = visible !== 0;
  node.textContent = visible ? "" : total ? "Нет задач по выбранному фильтру." : "Список задач пуст.";
}
