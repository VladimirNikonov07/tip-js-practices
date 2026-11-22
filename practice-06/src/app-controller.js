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

const API_METHODS = [
  "loadInitialData",
  "getTasks",
  "createTask",
  "updateTask",
  "setTaskCompleted",
  "deleteTask",
  "resetDemoData",
];

const VIEW_METHODS = [
  "setListState",
  "setTasks",
  "setCategories",
  "setTotal",
  "setFormTask",
  "showFormErrors",
  "setMutationPending",
  "notify",
];

function requireMethods(value, methods, label) {
  if (!value || typeof value !== "object") throw new TypeError(`${label} не передан.`);
  for (const method of methods) {
    if (typeof value[method] !== "function") {
      throw new TypeError(`${label} должен содержать метод ${method}().`);
    }
  }
}

function copyFilters(filters) {
  if (filters === null || typeof filters !== "object" || Array.isArray(filters)) {
    throw new TypeError("Фильтры должны быть обычным объектом.");
  }
  return { ...filters };
}

// Контроллер управляет состоянием и сценариями, но не обращается к document.
export function createAppController({ api, view, validateDraft = validateTaskDraft } = {}) {
  requireMethods(api, API_METHODS, "api");
  requireMethods(view, VIEW_METHODS, "view");
  if (typeof validateDraft !== "function") {
    throw new TypeError("validateDraft должен быть функцией.");
  }

  const state = {
    tasks: [],
    categories: [],
    filters: {},
    editingId: null,
    hasInitialData: false,
    activeLoad: null,
    loadSequence: 0,
    mutationPending: false,
    destroyed: false,
  };

  function showLoadedResult(result, includeCategories) {
    if (includeCategories) {
      state.categories = result.categories;
      state.hasInitialData = true;
      view.setCategories(state.categories);
    }

    state.tasks = result.tasks;
    view.setTasks(state.tasks, state.categories);
    const total = Number.isSafeInteger(result.meta?.total)
      ? result.meta.total
      : state.tasks.length;
    view.setTotal(total);
    view.setListState(state.tasks.length > 0 ? "ready" : "empty");
  }

  async function loadTasks({ initial = !state.hasInitialData } = {}) {
    if (state.destroyed) return undefined;

    if (state.activeLoad) state.activeLoad.abort();
    const controller = new AbortController();
    const sequence = ++state.loadSequence;
    state.activeLoad = controller;
    const filters = copyFilters(state.filters);

    view.setListState("loading");

    try {
      const result = initial
        ? await api.loadInitialData(filters, { signal: controller.signal })
        : await api.getTasks(filters, { signal: controller.signal });

      if (state.destroyed || sequence !== state.loadSequence || controller.signal.aborted) {
        return undefined;
      }

      showLoadedResult(result, initial);
      return result;
    } catch (error) {
      // Отмена предыдущего фильтра — штатное управление потоком, а не ошибка UI.
      if (state.destroyed || sequence !== state.loadSequence || controller.signal.aborted) {
        return undefined;
      }
      if (error instanceof ApiError && error.kind === "aborted") return undefined;

      view.setListState("error", messageForError(error));
      return undefined;
    } finally {
      if (state.activeLoad === controller) state.activeLoad = null;
    }
  }

  async function reloadCurrentTasks() {
    return loadTasks({ initial: !state.hasInitialData });
  }

  async function runMutation(operation, successMessage, afterSuccess) {
    if (state.destroyed || state.mutationPending) return undefined;
    state.mutationPending = true;
    view.setMutationPending(true);

    try {
      const result = await operation();
      if (state.destroyed) return result;
      if (typeof afterSuccess === "function") afterSuccess(result);
      view.notify(successMessage, "success");
      await reloadCurrentTasks();
      return result;
    } catch (error) {
      if (!state.destroyed) view.notify(messageForError(error), "error");
      return undefined;
    } finally {
      state.mutationPending = false;
      if (!state.destroyed) view.setMutationPending(false);
    }
  }

  function start(filters = {}) {
    state.filters = copyFilters(filters);
    return reloadCurrentTasks();
  }

  function applyFilters(filters = {}) {
    state.filters = copyFilters(filters);
    return reloadCurrentTasks();
  }

  function refresh() {
    return reloadCurrentTasks();
  }

  async function submit(draft) {
    if (state.destroyed || state.mutationPending) return undefined;

    let validation;
    try {
      validation = validateDraft(draft, state.categories);
    } catch (error) {
      view.notify(messageForError(error), "error");
      return undefined;
    }

    if (!validation || validation.valid !== true) {
      view.showFormErrors(validation?.errors ?? {});
      return undefined;
    }

    view.showFormErrors({});
    const editingId = state.editingId;
    const value = validation.value;

    return runMutation(
      () => editingId === null
        ? api.createTask(value)
        : api.updateTask(editingId, value),
      editingId === null ? "Задача создана." : "Изменения сохранены.",
      () => {
        state.editingId = null;
        view.setFormTask(null);
      },
    );
  }

  function beginEdit(id) {
    if (state.destroyed || state.mutationPending) return false;
    const task = state.tasks.find((item) => item.id === id);
    if (!task) return false;
    state.editingId = task.id;
    view.showFormErrors({});
    view.setFormTask(task);
    return true;
  }

  function cancelEdit() {
    if (state.destroyed || state.mutationPending) return false;
    state.editingId = null;
    view.showFormErrors({});
    view.setFormTask(null);
    return true;
  }

  async function toggleTask(id) {
    const task = state.tasks.find((item) => item.id === id);
    if (!task) return undefined;
    return runMutation(
      () => api.setTaskCompleted(id, !task.completed),
      task.completed ? "Задача возвращена в работу." : "Задача отмечена выполненной.",
    );
  }

  async function deleteTask(id) {
    if (!state.tasks.some((item) => item.id === id)) return undefined;
    return runMutation(
      () => api.deleteTask(id),
      "Задача удалена.",
      () => {
        if (state.editingId === id) {
          state.editingId = null;
          view.setFormTask(null);
          view.showFormErrors({});
        }
      },
    );
  }

  async function resetData() {
    return runMutation(
      () => api.resetDemoData(),
      "Учебные данные восстановлены.",
      () => {
        state.editingId = null;
        view.setFormTask(null);
        view.showFormErrors({});
      },
    );
  }

  function destroy() {
    if (state.destroyed) return;
    state.destroyed = true;
    state.loadSequence += 1;
    state.activeLoad?.abort();
    state.activeLoad = null;
  }

  return {
    start,
    applyFilters,
    refresh,
    submit,
    beginEdit,
    cancelEdit,
    toggleTask,
    deleteTask,
    resetData,
    destroy,
  };
}
