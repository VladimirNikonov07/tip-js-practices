
import { demoTasks, variantTasks, variantNumber } from "./data.js";

import {
  findTaskById,
  getPendingTasks,
  getTaskTitles,
  getTaskStats,
  addTask,
  setTaskCompleted,
  renameTask,
  removeTask,
} from "./task-service.js";

function printTasks(title, tasks) {
  console.log(`\n${title}`);

  for (const task of tasks) {
    console.log(
      `${task.id}. ${task.title} | Выполнена: ${task.completed} | Приоритет: ${task.priority}`
    );
  }
}

function printStats(title, tasks) {
  const { total, completed, pending, progress } = getTaskStats(tasks);

  console.log(`\n${title}`);
  console.log(`Всего задач: ${total}`);
  console.log(`Выполнено: ${completed}`);
  console.log(`Осталось: ${pending}`);

  if (total === 0) {
    console.log("Задач пока нет");
  } else {
    console.log(`Прогресс: ${progress.toFixed(1)}%`);
  }
}

function applyOperation(currentTasks, result, actionName) {
  if (result.ok) {
    console.log(`\n${actionName}: успешно`);
    return result.tasks;
  }

  console.log(`\n${actionName}: ошибка — ${result.error}`);
  return currentTasks;
}

// ОБЩИЙ СЦЕНАРИЙ

console.log("========== ОБЩИЙ СЦЕНАРИЙ ==========");

printTasks("Исходные задачи:", demoTasks);

console.log("\nНазвания задач:");
console.log(getTaskTitles(demoTasks));

console.log("\nНевыполненные задачи:");
console.log(getPendingTasks(demoTasks));

console.log("\nПоиск задачи с id = 4:");
console.log(findTaskById(demoTasks, 4));

printStats("Начальная сводка:", demoTasks);

let currentTasks = demoTasks;

currentTasks = applyOperation(
  currentTasks,
  addTask(currentTasks, 20, "Добавить проверку", "high"),
  "Добавление задачи"
);

printStats("После добавления:", currentTasks);

currentTasks = applyOperation(
  currentTasks,
  setTaskCompleted(currentTasks, 4, true),
  "Изменение статуса задачи 4"
);

printStats("После изменения статуса:", currentTasks);

currentTasks = applyOperation(
  currentTasks,
  renameTask(currentTasks, 10, "Подготовить инструкцию запуска"),
  "Переименование задачи 10"
);

printStats("После переименования:", currentTasks);

currentTasks = applyOperation(
  currentTasks,
  removeTask(currentTasks, 7),
  "Удаление задачи 7"
);

printStats("После удаления:", currentTasks);

printTasks("Итоговый список:", currentTasks);

// Проверка обработки ошибки

currentTasks = applyOperation(
  currentTasks,
  addTask(currentTasks, 20, "Повторная задача", "high"),
  "Попытка повторного добавления id = 20"
);

printTasks("Список после обработки ошибки:", currentTasks);

// Проверка исходных данных

console.log("\nИсходный массив demoTasks после всех операций:");
printTasks("Проверка исходных данных:", demoTasks);

printStats("Итоговая сводка общего сценария:", currentTasks);


// ИНДИВИДУАЛЬНЫЙ СЦЕНАРИЙ

console.log("\n========== ИНДИВИДУАЛЬНЫЙ СЦЕНАРИЙ ==========");
console.log(`Номер варианта: ${variantNumber}`);

printTasks("Исходные задачи варианта:", variantTasks);
printStats("Начальная сводка варианта:", variantTasks);

const priorityByVariant = {
  1: "high",
  2: "medium",
  3: "low",
  4: "high",
  5: "medium",
  6: "low",
  7: "high",
  8: "low",
};

let variantCurrentTasks = variantTasks;

variantCurrentTasks = applyOperation(
  variantCurrentTasks,
  addTask(
    variantCurrentTasks,
    80,
    "Выполнить дополнительную задачу",
    priorityByVariant[variantNumber]
  ),
  "Добавление задачи варианта"
);

variantCurrentTasks = applyOperation(
  variantCurrentTasks,
  setTaskCompleted(variantCurrentTasks, 11, true),
  "Изменение статуса задачи 11"
);

variantCurrentTasks = applyOperation(
  variantCurrentTasks,
  renameTask(variantCurrentTasks, 23, "Обновить описание задачи"),
  "Переименование задачи 23"
);

variantCurrentTasks = applyOperation(
  variantCurrentTasks,
  removeTask(variantCurrentTasks, 37),
  "Удаление задачи 37"
);

variantCurrentTasks = applyOperation(
  variantCurrentTasks,
  addTask(
    variantCurrentTasks,
    80,
    "Повторное добавление",
    priorityByVariant[variantNumber]
  ),
  "Проверка повторного добавления id = 80"
);
console.log("\n========== СОБСТВЕННЫЕ ПРОВЕРКИ ==========");

// Проверка 1: добавление после удаления
let testTasks = [...demoTasks];

let testResult = removeTask(testTasks, 7);

if (testResult.ok) {
  testTasks = testResult.tasks;
}

testResult = addTask(testTasks, 90, "Моя тестовая задача", "low");

console.log("Проверка 1:", testResult.ok);

// Проверка 2: изменение первой задачи
testResult = renameTask(demoTasks, 1, "Новое название первой задачи");

console.log("Проверка 2:", testResult.ok);

// Проверка 3: изменение последней задачи
testResult = setTaskCompleted(demoTasks, 10, false);

console.log("Проверка 3:", testResult.ok);
printTasks("Итоговый список варианта:", variantCurrentTasks);
printStats("Итоговая сводка варианта:", variantCurrentTasks);

console.log("\nИсходные данные варианта после всех операций:");
printTasks("Проверка сохранности variantTasks:", variantTasks);

console.log("\n========== РАБОТА ЗАВЕРШЕНА ==========");
