
import { demoTasks } from "./data.js";

import {
  addTask,
  setTaskCompleted,
  renameTask,
  removeTask
} from "./task-service.js";


// ========================================
// 1. ПРОВЕРКА ДОБАВЛЕНИЯ
// ========================================

console.log("1. ДОБАВЛЕНИЕ ЗАДАЧИ");

const added = addTask(
  demoTasks,
  20,
  "Добавить проверку",
  "high"
);

console.log(added);

console.log("Старый размер:", demoTasks.length);
console.log("Новый размер:", added.tasks.length);


// ========================================
// 2. ПРОВЕРКА ИЗМЕНЕНИЯ СТАТУСА
// ========================================

console.log("2. ИЗМЕНЕНИЕ СТАТУСА");

const completed = setTaskCompleted(demoTasks, 4, true);

console.log(completed);

console.log(
  "Старый статус:",
  demoTasks.find((task) => task.id === 4).completed
);

console.log(
  "Новый статус:",
  completed.tasks.find((task) => task.id === 4).completed
);


// ========================================
// 3. ПРОВЕРКА ПЕРЕИМЕНОВАНИЯ
// ========================================

console.log("3. ПЕРЕИМЕНОВАНИЕ");

const renamed = renameTask(
  demoTasks,
  10,
  "  Подготовить инструкцию запуска  "
);

console.log(renamed);


// ========================================
// 4. ПРОВЕРКА УДАЛЕНИЯ
// ========================================

console.log("4. УДАЛЕНИЕ");

const removed = removeTask(demoTasks, 7);

console.log(removed);

console.log(
  "Оставшиеся ID:",
  removed.tasks.map((task) => task.id)
);


// ========================================
// 5. ПРОВЕРКА ОШИБОК
// ========================================

console.log("5. ПРОВЕРКА ОШИБОК");

console.log(
  "Повторный ID:",
  addTask(demoTasks, 4, "Новая задача")
);

console.log(
  "Неправильный статус:",
  setTaskCompleted(demoTasks, 4, "true")
);

console.log(
  "Пустое название:",
  renameTask(demoTasks, 10, "   ")
);

console.log(
  "Удаление несуществующей задачи:",
  removeTask(demoTasks, 999)
);


// ========================================
// 6. ПРОВЕРКА НЕИЗМЕННОСТИ
// ========================================

console.log("6. ПРОВЕРКА НЕИЗМЕННОСТИ");

const updated = setTaskCompleted(demoTasks, 4, true);

console.log(
  "Массив новый:",
  updated.tasks !== demoTasks
);

console.log(
  "Объект задачи новый:",
  updated.tasks.find((task) => task.id === 4) !==
  demoTasks.find((task) => task.id === 4)
);

console.log(
  "Исходный статус сохранён:",
  demoTasks.find((task) => task.id === 4).completed === false
);

console.log(
  "Исходное количество задач:",
  demoTasks.length
);
