import { validateTaskDraft } from "./src/form-validation.js";
const tasks = [];
const draft = { id: "20", priority: "high" };
console.log(validateTaskDraft({ ...draft, title: "  Изучить localStorage  " }, tasks));
console.log(validateTaskDraft({ ...draft, title: "   " }, tasks));
