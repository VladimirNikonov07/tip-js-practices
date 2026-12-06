import { ApiError } from "./api-client.js";
import { validateTaskDraft } from "./form-validation.js";
export function messageForError(error) {
  if (!(error instanceof ApiError)) return "Не удалось выполнить операцию.";
  if (error.kind === "timeout") return "Сервер не ответил вовремя. Попробуйте ещё раз.";
  if (error.kind === "network") return "Нет соединения с учебным API. Проверьте, запущен ли npm start.";
  if (error.kind === "invalid-response") return "Сервер вернул ответ неожиданного формата.";
  if (error.kind === "http" && error.status === 404) return "Запись уже отсутствует на сервере. Обновите список.";
  if (error.kind === "http") return error.message || `Сервер вернул ошибку ${error.status}.`;
  return "Не удалось выполнить операцию.";
}

export function createAppController({ api, view, validateDraft = validateTaskDraft } = {}) {
  if (!api?.getTasks || !api?.loadInitialData || !view?.setListState)
    throw new TypeError("Отсутствует API или представление.");
  let tasks = [], categories = [], filters = {}, editingId = null;
  let initialized = false, loading = null, busy = false, disposed = false;

  async function refresh() {
    loading?.abort();
    const request = new AbortController();
    loading = request;
    view.setListState("loading");
    try {
      const options = { signal: request.signal };
      const result = initialized ? await api.getTasks(filters, options)
                                 : await api.loadInitialData(filters, options);
      if (request !== loading || disposed) return;
      if (!initialized) {
        categories = result.categories;
        view.setCategories(categories);
        initialized = true;
      }
      tasks = result.tasks;
      view.setTasks(tasks, categories);
      view.setTotal(result.meta.total);
      view.setListState(tasks.length ? "ready" : "empty");
    } catch (error) {
      if (request !== loading || disposed || error.kind === "aborted") return;
      view.setListState("error", messageForError(error));
    }
  }

  function applyFilters(next = {}) {
    filters = { ...next };
    return refresh();
  }

  function cancelEdit() {
    editingId = null;
    view.setFormTask(null);
    view.showFormErrors({});
  }

  async function mutate(action, success) {
    if (busy || disposed) return;
    busy = true;
    view.setMutationPending(true);
    try {
      await action();
      if (disposed) return;
      cancelEdit();
      await refresh();
      if (!disposed) view.notify(success, "success");
    } catch (error) {
      if (!disposed) {
        if (error.details) view.showFormErrors(error.details);
        view.notify(messageForError(error), "error");
      }
    } finally {
      busy = false;
      if (!disposed) view.setMutationPending(false);
    }
  }

  function toggleTask(id) {
    const task = tasks.find(item => item.id === id);
    if (!task) return;
    return mutate(() => api.setTaskCompleted(id, !task.completed), "Статус задачи изменён.");
  }

  function beginEdit(id) {
    const task = tasks.find(item => item.id === id);
    if (task) { editingId = id; view.setFormTask(task); view.showFormErrors({}); }
  }

  function submit(draft) {
    const result = validateDraft(draft, categories);
    view.showFormErrors(result.errors);
    if (!result.valid) return;
    const id = editingId;
    return mutate(() => id === null ? api.createTask(result.value) : api.updateTask(id, result.value),
                  "Задача сохранена.");
  }

  return {
    start: applyFilters, applyFilters, refresh, submit, beginEdit, cancelEdit, toggleTask,
    deleteTask: id => mutate(() => api.deleteTask(id), "Задача удалена."),
    resetData: () => mutate(() => api.resetDemoData(), "Данные восстановлены."),
    destroy() { disposed = true; loading?.abort(); },
  };
}
