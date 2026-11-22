
export function getVisibleTasks(tasks, filter = "all") {
  // Проверяем, что передан массив.
  if (!Array.isArray(tasks)) {
    return [];
  }

  // Фильтр всех задач.
  if (filter === "all") {
    return [...tasks];
  }

  // Фильтр невыполненных задач.
  if (filter === "pending") {
    return tasks.filter((task) => task.completed === false);
  }

  // Фильтр выполненных задач.
  if (filter === "completed") {
    return tasks.filter((task) => task.completed === true);
  }

  // Неизвестный фильтр возвращает пустой массив.
  return [];
}
