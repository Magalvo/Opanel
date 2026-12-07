// The sentences of `sprintRuleSentence` (WS-143, WS-144; WI-184), one per problem code of
// the sprint rules, read the same on the task page, the board and the backlog.
export const sprintRules = {
  en: {
    "sprintRules.no_active_sprint":
      "No sprint is active. Start one from the backlog to put tasks on the board.",
    "sprintRules.subtask_follows_parent":
      "A sub-task stays where its parent is. Move the parent instead.",
    "sprintRules.sprint_completed": "This task belongs to a completed sprint's record.",
    "sprintRules.sprints_disabled": "This project does not use sprints.",
  },
  "pt-PT": {
    "sprintRules.no_active_sprint":
      "Nenhum sprint está ativo. Inicie um a partir do backlog para pôr tarefas no quadro.",
    "sprintRules.subtask_follows_parent":
      "Uma subtarefa fica onde está a tarefa-mãe. Mova antes a tarefa-mãe.",
    "sprintRules.sprint_completed": "Esta tarefa pertence ao registo de um sprint concluído.",
    "sprintRules.sprints_disabled": "Este projeto não usa sprints.",
  },
} as const;
