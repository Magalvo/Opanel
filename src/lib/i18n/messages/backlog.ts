// The backlog and its rows (WI-182). The drag announcements, "Retry", the live-updates
// notice and the "Add task" dialog are the board's sentences (`board.*`).
export const backlog = {
  en: {
    "backlog.heading": "Backlog",
    "backlog.messages": "Backlog messages",
    "backlog.archived": "This project is archived. The backlog is read-only.",
    "backlog.wasArchived": "This project was archived. The backlog is read-only.",
    "backlog.loading": "Loading the backlog…",
    "backlog.loadFailed": "Could not load the backlog.",
    "backlog.empty": "The backlog is empty.",
    "backlog.added": "{key} was added to the backlog.",
    "backlog.movedToColumn": "{key} was moved to {column}.",
    "backlog.moveToBoard": "Move to board",
    "backlog.drag.instructions":
      "To pick up a task, press Space or Enter. Use the up and down arrow keys to move it. " +
      "Press Space or Enter again to drop it, or Escape to cancel.",
    "backlog.drag.theTask": "The task",
    "backlog.drag.place": "position {index} of {total}",
    "backlog.drag.notOver": "{key} is not over the backlog.",
    "backlog.moveFailed.conflict": "Someone else changed {key}. The backlog was refreshed.",
    "backlog.moveFailed.gone": "{key} no longer exists. The backlog was refreshed.",
    "backlog.moveFailed.other": "Could not move {key}. The backlog was refreshed.",
  },
  "pt-PT": {
    "backlog.heading": "Backlog",
    "backlog.messages": "Mensagens do backlog",
    "backlog.archived": "Este projeto está arquivado. O backlog é só de leitura.",
    "backlog.wasArchived": "Este projeto foi arquivado. O backlog é só de leitura.",
    "backlog.loading": "A carregar o backlog…",
    "backlog.loadFailed": "Não foi possível carregar o backlog.",
    "backlog.empty": "O backlog está vazio.",
    "backlog.added": "{key} foi adicionada ao backlog.",
    "backlog.movedToColumn": "{key} foi movida para {column}.",
    "backlog.moveToBoard": "Mover para o quadro",
    "backlog.drag.instructions":
      "Para pegar numa tarefa, prima Espaço ou Enter. Use as setas para cima e para baixo " +
      "para a mover. Prima Espaço ou Enter de novo para a largar, ou Escape para cancelar.",
    "backlog.drag.theTask": "A tarefa",
    "backlog.drag.place": "posição {index} de {total}",
    "backlog.drag.notOver": "{key} não está sobre o backlog.",
    "backlog.moveFailed.conflict": "Outra pessoa alterou {key}. O backlog foi atualizado.",
    "backlog.moveFailed.gone": "{key} já não existe. O backlog foi atualizado.",
    "backlog.moveFailed.other": "Não foi possível mover {key}. O backlog foi atualizado.",
  },
} as const;
