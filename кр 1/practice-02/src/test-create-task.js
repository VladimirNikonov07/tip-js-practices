import { createTask } from "./task-service.js";

// Проверка 1: обычное создание
console.log(createTask(20, "Новая задача", "high"));

// Проверка 2: приоритет по умолчанию
console.log(createTask(21, "Изучить JavaScript"));

// Проверка 3: пробелы в названии
console.log(createTask(22, "  Проверить код  "));

// Проверка 4: неправильный ID
console.log(createTask(0, "Новая задача"));

// Проверка 5: пустое название
console.log(createTask(23, "   "));

// Проверка 6: неправильный приоритет
console.log(createTask(24, "Новая задача", "urgent"));
import { demoTasks } from "./data.js";

import {
  findTaskById,
  getPendingTasks,
  getTaskTitles,
  getTaskStats
} from "./task-service.js";

console.log("1. Поиск задачи:");
console.log(findTaskById(demoTasks, 4));

console.log("2. Невыполненные задачи:");
console.log(getPendingTasks(demoTasks));

console.log("3. Названия задач:");
console.log(getTaskTitles(demoTasks));

console.log("4. Статистика:");
console.log(getTaskStats(demoTasks));

console.log("5. Проверка пустого списка:");
console.log(getTaskStats([]));