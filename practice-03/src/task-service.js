// Заготовка модуля. throw ниже отмечает отсутствие реализации,
// а не способ обработки некорректных данных в готовом решении.
// Для предусмотренных ошибок необходимо возвращать { ok: false, error: "..." }.
// console.log(), prompt(), document и чтение внешнего состояния здесь не нужны.

export function createTask(id, title, priority = "medium") {

  // Проверяем идентификатор
  if (!Number.isSafeInteger(id) || id <= 0) {
    return {
      ok: false,
      error: "ID должен быть положительным целым числом"
    };
  }

  // Проверяем тип названия
  if (typeof title !== "string") {
    return {
      ok: false,
      error: "Название задачи должно быть строкой"
    };
  }

  // Убираем пробелы по краям
  const cleanTitle = title.trim();

  // Проверяем длину названия
  if (cleanTitle.length < 1 || cleanTitle.length > 100) {
    return {
      ok: false,
      error: "Название должно содержать от 1 до 100 символов"
    };
  }

  // Проверяем приоритет
  if (!["low", "medium", "high"].includes(priority)) {
    return {
      ok: false,
      error: "Неверный приоритет задачи"
    };
  }

  // Создаём новую задачу
  const task = {
    id: id,
    title: cleanTitle,
    completed: false,
    priority: priority
  };

  // Возвращаем успешный результат
  return {
    ok: true,
    task: task
  };
}
export function findTaskById(tasks, id) {
  return tasks.find((task) => task.id === id);
}

export function getPendingTasks(tasks) {
  return tasks.filter((task) => task.completed === false);
}

export function getTaskTitles(tasks) {
  return tasks.map((task) => task.title);
}

export function getTaskStats(tasks) {
  const total = tasks.length;

  let completed = 0;

  for (const task of tasks) {
    if (task.completed === true) {
      completed++;
    }
  }

  const pending = total - completed;

  const progress = total === 0
    ? 0
    : (completed / total) * 100;

  return {
    total,
    completed,
    pending,
    progress
  };
}


// Проверка правильности ID
function validateTaskId(id) {
  if (!Number.isSafeInteger(id) || id <= 0) {
    return {
      ok: false,
      error: "ID должен быть положительным целым числом"
    };
  }

  return {
    ok: true
  };
}


// Проверка и очистка названия задачи
function validateTaskTitle(title) {
  if (typeof title !== "string") {
    return {
      ok: false,
      error: "Название задачи должно быть строкой"
    };
  }

  const cleanTitle = title.trim();

  if (cleanTitle.length < 1 || cleanTitle.length > 100) {
    return {
      ok: false,
      error: "Название должно содержать от 1 до 100 символов"
    };
  }

  return {
    ok: true,
    title: cleanTitle
  };
}

export function addTask(tasks, id, title, priority = "medium") {

  // 1. Проверяем ID
  const idCheck = validateTaskId(id);

  if (!idCheck.ok) {
    return idCheck;
  }

  // 2. Проверяем, нет ли задачи с таким ID
  const existingTask = tasks.find((task) => task.id === id);

  if (existingTask !== undefined) {
    return {
      ok: false,
      error: "Задача с таким ID уже существует"
    };
  }

  // 3. Создаём новую задачу через createTask
  const creationResult = createTask(id, title, priority);

  if (!creationResult.ok) {
    return creationResult;
  }

  // 4. Создаём новый массив с новой задачей в конце
  const newTasks = [...tasks, creationResult.task];

  // 5. Возвращаем результат
  return {
    ok: true,
    tasks: newTasks
  };
}

export function setTaskCompleted(tasks, id, completed) {

  // 1. Проверяем ID
  const idCheck = validateTaskId(id);

  if (!idCheck.ok) {
    return idCheck;
  }

  // 2. Проверяем тип completed
  if (typeof completed !== "boolean") {
    return {
      ok: false,
      error: "Статус выполнения должен быть true или false"
    };
  }

  // 3. Ищем задачу
  const existingTask = tasks.find((task) => task.id === id);

  if (existingTask === undefined) {
    return {
      ok: false,
      error: "Задача с таким ID не найдена"
    };
  }

  // 4. Создаём новый массив и обновляем нужную задачу
  const newTasks = tasks.map((task) => {
    if (task.id === id) {
      return {
        ...task,
        completed: completed
      };
    }

    return task;
  });

  // 5. Возвращаем результат
  return {
    ok: true,
    tasks: newTasks
  };
}

export function renameTask(tasks, id, title) {

  // 1. Проверяем ID
  const idCheck = validateTaskId(id);

  if (!idCheck.ok) {
    return idCheck;
  }

  // 2. Ищем задачу
  const existingTask = tasks.find((task) => task.id === id);

  if (existingTask === undefined) {
    return {
      ok: false,
      error: "Задача с таким ID не найдена"
    };
  }

  // 3. Проверяем новое название
  const titleCheck = validateTaskTitle(title);

  if (!titleCheck.ok) {
    return titleCheck;
  }

  // 4. Создаём новый массив и изменяем только название
  const newTasks = tasks.map((task) => {
    if (task.id === id) {
      return {
        ...task,
        title: titleCheck.title
      };
    }

    return task;
  });

  // 5. Возвращаем результат
  return {
    ok: true,
    tasks: newTasks
  };
}

export function removeTask(tasks, id) {

  // 1. Проверяем ID
  const idCheck = validateTaskId(id);

  if (!idCheck.ok) {
    return idCheck;
  }

  // 2. Проверяем наличие задачи
  const existingTask = tasks.find((task) => task.id === id);

  if (existingTask === undefined) {
    return {
      ok: false,
      error: "Задача с таким ID не найдена"
    };
  }

  // 3. Создаём новый массив без нужной задачи
  const newTasks = tasks.filter((task) => task.id !== id);

  // 4. Возвращаем результат
  return {
    ok: true,
    tasks: newTasks
  };
}