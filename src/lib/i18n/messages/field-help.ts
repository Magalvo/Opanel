// The help boxes of `FieldHelp` (WS-151), shared by every form that has one (WI-184 owns
// them). Each field has a name, put in "About {name}", and a text. A rule's numbers come in
// as values from the constants the validation uses (`field-help/texts.ts`).
export const fieldHelp = {
  en: {
    "fieldHelp.about": "About {name}",

    "fieldHelp.taskType.name": "type",
    "fieldHelp.taskType.text":
      "What kind of work this is: a task, a story or a bug. A bug also has a severity, and the reports agents file about it.",
    "fieldHelp.severity.name": "severity",
    "fieldHelp.severity.text":
      "How badly the bug hurts the people who use the product. An agent that reports the bug sets it, and you can change it.",
    "fieldHelp.priority.name": "priority",
    "fieldHelp.priority.text":
      "How urgent the task is compared with the others. It shows on the card, and the task list can be sorted by it.",
    "fieldHelp.storyPoints.name": "story points",
    "fieldHelp.storyPoints.text":
      "An estimate of the effort, not of the time. From 0 to {max}, in steps of {step}. Leave it empty for no estimate.",
    "fieldHelp.sprint.name": "sprint",
    "fieldHelp.sprint.text":
      "The sprint the task is planned for. A sub-task is always in its parent's sprint.",
    "fieldHelp.epic.name": "epic",
    "fieldHelp.epic.text":
      "The larger piece of work this task belongs to; the epic's progress counts it. A sub-task follows its parent's epic.",
    "fieldHelp.team.name": "team",
    "fieldHelp.team.text":
      "The team responsible for the task. The person, if there is one, does the work; the team owns it.",
    "fieldHelp.dueDate.name": "due date",
    "fieldHelp.dueDate.text":
      "The day the task should be done by. After it the task shows as overdue, unless it is in a done column.",
    "fieldHelp.parent.name": "parent",
    "fieldHelp.parent.text":
      "Makes this task a sub-task of another task of the project. A sub-task follows its parent's epic and sprint, and has no sub-tasks of its own.",
    "fieldHelp.linkType.name": "link type",
    "fieldHelp.linkType.text":
      "How this task relates to the other one, for example it blocks it or duplicates it. The other task shows the same link the other way round.",

    "fieldHelp.projectKey.name": "key",
    "fieldHelp.projectKey.text":
      "A short code that starts the key of every task, as in KEY-12. {min} to {max} letters and digits, starting with a letter. It never changes.",
    "fieldHelp.columnCategory.name": "category",
    "fieldHelp.columnCategory.text":
      "Whether the column holds work to do, in progress or done. A task in a done column counts as finished, and is never overdue.",
    "fieldHelp.useSprints.name": "use sprints",
    "fieldHelp.useSprints.text":
      "Turns sprints on or off for this project. It asks first, and sprints cannot be turned off while one is active.",
    "fieldHelp.triageTeam.name": "triage team",
    "fieldHelp.triageTeam.text":
      "Gets the bugs that agents report when their layer is unknown, or when that layer has no team.",
    "fieldHelp.frontendTeam.name": "Frontend team",
    "fieldHelp.frontendTeam.text":
      "Gets the bugs that agents report in the Frontend layer. With no team here, they go to the triage team.",
    "fieldHelp.apiTeam.name": "API team",
    "fieldHelp.apiTeam.text":
      "Gets the bugs that agents report in the API layer. With no team here, they go to the triage team.",
    "fieldHelp.backendTeam.name": "Backend team",
    "fieldHelp.backendTeam.text":
      "Gets the bugs that agents report in the Backend layer. With no team here, they go to the triage team.",

    "fieldHelp.sprintGoal.name": "goal",
    "fieldHelp.sprintGoal.text":
      "What the team means to achieve in this sprint, in a sentence or two. It is optional.",
    "fieldHelp.sprintStart.name": "start date",
    "fieldHelp.sprintStart.text":
      "The first day of the sprint. The sprint does not start by itself on that day: starting it is a separate step.",
    "fieldHelp.sprintEnd.name": "end date",
    "fieldHelp.sprintEnd.text":
      "The last day of the sprint, on or after its start date. The sprint does not end by itself: someone completes it.",
    "fieldHelp.unfinishedWork.name": "unfinished work",
    "fieldHelp.unfinishedWork.text":
      "Where the tasks that are not done go: the backlog, a planned sprint or a new one. The done tasks stay in this sprint's record.",

    "fieldHelp.agentRole.name": "role",
    "fieldHelp.agentRole.text":
      "What the agent is for. The role decides which scopes the agent can be given.",
    "fieldHelp.agentScopes.name": "scopes",
    "fieldHelp.agentScopes.text":
      "What the agent's tokens may do. Give only the scopes it needs: a request outside them is refused.",
    "fieldHelp.agentProjects.name": "projects",
    "fieldHelp.agentProjects.text":
      "Which projects the agent can reach. All projects includes the projects created later.",
    "fieldHelp.tokenName.name": "token name",
    "fieldHelp.tokenName.text":
      "Tells this token apart from the agent's others, for example by where it is used. Only people see it.",
    "fieldHelp.tokenExpiry.name": "expiry",
    "fieldHelp.tokenExpiry.text":
      "How long the token works: {expiries}. It can be revoked at any time.",

    "fieldHelp.personRole.name": "role",
    "fieldHelp.personRole.text":
      "What the person may do. A Viewer reads, a Member works on tasks, a Manager also runs projects and teams, and an Admin also manages people and agents.",
    "fieldHelp.password.name": "password",
    "fieldHelp.password.text":
      "At least {min} characters, with no other rule. A long phrase is easier to remember and harder to guess.",
  },
  "pt-PT": {
    "fieldHelp.about": "Ajuda: {name}",

    "fieldHelp.taskType.name": "tipo",
    "fieldHelp.taskType.text":
      "Que tipo de trabalho é: uma tarefa, uma história ou um erro. Um erro tem também uma gravidade e os relatórios que os agentes enviam sobre ele.",
    "fieldHelp.severity.name": "gravidade",
    "fieldHelp.severity.text":
      "Quanto o erro prejudica quem usa o produto. O agente que reporta o erro define-a, e pode alterá-la.",
    "fieldHelp.priority.name": "prioridade",
    "fieldHelp.priority.text":
      "Quão urgente é a tarefa em comparação com as outras. Aparece no cartão, e a lista de tarefas pode ser ordenada por ela.",
    "fieldHelp.storyPoints.name": "pontos de história",
    "fieldHelp.storyPoints.text":
      "Uma estimativa do esforço, não do tempo. De 0 a {max}, em passos de {step}. Deixe vazio para não estimar.",
    "fieldHelp.sprint.name": "sprint",
    "fieldHelp.sprint.text":
      "O sprint para o qual a tarefa está planeada. Uma subtarefa está sempre no sprint da tarefa-mãe.",
    "fieldHelp.epic.name": "épico",
    "fieldHelp.epic.text":
      "O trabalho maior a que esta tarefa pertence; o progresso do épico conta-a. Uma subtarefa segue o épico da tarefa-mãe.",
    "fieldHelp.team.name": "equipa",
    "fieldHelp.team.text":
      "A equipa responsável pela tarefa. A pessoa, se houver, faz o trabalho; a equipa é dona dele.",
    "fieldHelp.dueDate.name": "prazo",
    "fieldHelp.dueDate.text":
      "O dia até ao qual a tarefa deve estar feita. Depois dele a tarefa aparece em atraso, a não ser que esteja numa coluna de concluídas.",
    "fieldHelp.parent.name": "tarefa-mãe",
    "fieldHelp.parent.text":
      "Torna esta tarefa uma subtarefa de outra tarefa do projeto. Uma subtarefa segue o épico e o sprint da tarefa-mãe e não tem subtarefas.",
    "fieldHelp.linkType.name": "tipo de ligação",
    "fieldHelp.linkType.text":
      "Como esta tarefa se relaciona com a outra, por exemplo bloqueia-a ou duplica-a. A outra tarefa mostra a mesma ligação no sentido inverso.",

    "fieldHelp.projectKey.name": "chave",
    "fieldHelp.projectKey.text":
      "Um código curto que inicia a chave de cada tarefa, como em KEY-12. De {min} a {max} letras e algarismos, a começar por uma letra. Nunca muda.",
    "fieldHelp.columnCategory.name": "categoria",
    "fieldHelp.columnCategory.text":
      "Se a coluna tem trabalho por fazer, em curso ou concluído. Uma tarefa numa coluna de concluídas conta como terminada e nunca fica em atraso.",
    "fieldHelp.useSprints.name": "usar sprints",
    "fieldHelp.useSprints.text":
      "Liga ou desliga os sprints neste projeto. Pede confirmação, e os sprints não podem ser desligados enquanto houver um ativo.",
    "fieldHelp.triageTeam.name": "equipa de triagem",
    "fieldHelp.triageTeam.text":
      "Recebe os erros que os agentes reportam quando a camada é desconhecida ou quando essa camada não tem equipa.",
    "fieldHelp.frontendTeam.name": "equipa de Frontend",
    "fieldHelp.frontendTeam.text":
      "Recebe os erros que os agentes reportam na camada Frontend. Sem equipa aqui, vão para a equipa de triagem.",
    "fieldHelp.apiTeam.name": "equipa de API",
    "fieldHelp.apiTeam.text":
      "Recebe os erros que os agentes reportam na camada API. Sem equipa aqui, vão para a equipa de triagem.",
    "fieldHelp.backendTeam.name": "equipa de Backend",
    "fieldHelp.backendTeam.text":
      "Recebe os erros que os agentes reportam na camada Backend. Sem equipa aqui, vão para a equipa de triagem.",

    "fieldHelp.sprintGoal.name": "objetivo",
    "fieldHelp.sprintGoal.text":
      "O que a equipa pretende alcançar neste sprint, numa ou duas frases. É opcional.",
    "fieldHelp.sprintStart.name": "data de início",
    "fieldHelp.sprintStart.text":
      "O primeiro dia do sprint. O sprint não começa sozinho nesse dia: iniciá-lo é um passo à parte.",
    "fieldHelp.sprintEnd.name": "data de fim",
    "fieldHelp.sprintEnd.text":
      "O último dia do sprint, igual ou posterior à data de início. O sprint não termina sozinho: alguém o conclui.",
    "fieldHelp.unfinishedWork.name": "trabalho por terminar",
    "fieldHelp.unfinishedWork.text":
      "Para onde vão as tarefas que não estão concluídas: o backlog, um sprint planeado ou um novo. As concluídas ficam no registo deste sprint.",

    "fieldHelp.agentRole.name": "função",
    "fieldHelp.agentRole.text":
      "Para que serve o agente. A função decide que âmbitos lhe podem ser dados.",
    "fieldHelp.agentScopes.name": "âmbitos",
    "fieldHelp.agentScopes.text":
      "O que os tokens do agente podem fazer. Dê só os âmbitos de que precisa: um pedido fora deles é recusado.",
    "fieldHelp.agentProjects.name": "projetos",
    "fieldHelp.agentProjects.text":
      "Que projetos o agente pode alcançar. Todos os projetos inclui os projetos criados mais tarde.",
    "fieldHelp.tokenName.name": "nome do token",
    "fieldHelp.tokenName.text":
      "Distingue este token dos outros do agente, por exemplo pelo sítio onde é usado. Só as pessoas o veem.",
    "fieldHelp.tokenExpiry.name": "validade",
    "fieldHelp.tokenExpiry.text":
      "Durante quanto tempo o token funciona: 30 dias, 90 dias, 1 ano ou sem validade. Pode ser revogado a qualquer momento.",

    "fieldHelp.personRole.name": "função",
    "fieldHelp.personRole.text":
      "O que a pessoa pode fazer. Um Leitor lê, um Membro trabalha nas tarefas, um Gestor também gere projetos e equipas, e um Administrador também gere pessoas e agentes.",
    "fieldHelp.password.name": "palavra-passe",
    "fieldHelp.password.text":
      "Pelo menos {min} caracteres, sem outra regra. Uma frase longa é mais fácil de lembrar e mais difícil de adivinhar.",
  },
} as const;
