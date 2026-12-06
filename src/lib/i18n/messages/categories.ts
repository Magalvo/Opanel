// The words for a column's category (WI-182; canonical doc 0010 decision 15). A column's
// own name is stored text and never comes from here.
export const categories = {
  en: {
    "category.todo": "To do",
    "category.in_progress": "In progress",
    "category.done": "Done",
  },
  "pt-PT": {
    "category.todo": "Por fazer",
    "category.in_progress": "Em curso",
    "category.done": "Concluído",
  },
} as const;
