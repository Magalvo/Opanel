// A task's due date as `DueDateText` writes it (WI-181). The date is formatted first.
export const dueDate = {
  en: {
    "dueDate.due": "Due {date}",
    "dueDate.overdue": "Overdue, due {date}",
  },
  "pt-PT": {
    "dueDate.due": "Prazo: {date}",
    "dueDate.overdue": "Em atraso, prazo: {date}",
  },
} as const;
