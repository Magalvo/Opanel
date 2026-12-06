// A task's type, priority, severity and story points, as a card shows them (WI-182). The
// due date's words are `dueDate.*` (WI-181). The task list, the task page and the activity reuse these keys.
export const taskMeta = {
  en: {
    "taskMeta.type.task": "Task",
    "taskMeta.type.bug": "Bug",
    "taskMeta.type.story": "Story",
    "taskMeta.priorityLabel": "Priority: {priority}",
    "taskMeta.priority.none": "None",
    "taskMeta.priority.low": "Low",
    "taskMeta.priority.medium": "Medium",
    "taskMeta.priority.high": "High",
    "taskMeta.priority.urgent": "Urgent",
    "taskMeta.severityLabel": "Severity: ",
    "taskMeta.severity.low": "Low",
    "taskMeta.severity.medium": "Medium",
    "taskMeta.severity.high": "High",
    "taskMeta.severity.critical": "Critical",
    "taskMeta.storyPoints": {
      one: "{count} story point",
      other: "{count} story points",
    },
  },
  "pt-PT": {
    "taskMeta.type.task": "Tarefa",
    "taskMeta.type.bug": "Erro",
    "taskMeta.type.story": "História",
    "taskMeta.priorityLabel": "Prioridade: {priority}",
    "taskMeta.priority.none": "Nenhuma",
    "taskMeta.priority.low": "Baixa",
    "taskMeta.priority.medium": "Média",
    "taskMeta.priority.high": "Alta",
    "taskMeta.priority.urgent": "Urgente",
    "taskMeta.severityLabel": "Gravidade: ",
    "taskMeta.severity.low": "Baixa",
    "taskMeta.severity.medium": "Média",
    "taskMeta.severity.high": "Alta",
    "taskMeta.severity.critical": "Crítica",
    "taskMeta.storyPoints": {
      one: "{count} ponto de história",
      other: "{count} pontos de história",
    },
  },
} as const;
