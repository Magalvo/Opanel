import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { InterfaceLanguageProvider } from "@/components/interface-language";
import {
  formatCalendarDate,
  formatRelativeTime,
  formatTimestamp,
  type InterfaceLanguage,
} from "@/lib/i18n";
import type { ActivityEvent } from "@/lib/schemas/activity";

import { ActivityLine, relativeTime } from "./activity-text";

// The sentences of the timeline (WS-119 section 3, tests 1 to 3).

const ada = { id: "66666666-6666-4666-8666-666666666666", name: "Ada Lovelace", kind: "human" };
const bot = { id: "14141414-1414-4414-8414-141414141414", name: "QA Bot", kind: "agent" };
const team = (name: string | null) => ({ id: "77777777-7777-4777-8777-777777777777", name });
const column = (name: string | null) => ({ id: "11111111-1111-4111-8111-111111111111", name });
const NOW = new Date("2026-11-24T12:00:00.000Z");

function event(fields: Partial<ActivityEvent>): ActivityEvent {
  return {
    kind: "event",
    id: "1",
    type: "field_changed",
    field: null,
    oldValue: null,
    newValue: null,
    actor: { ...ada, kind: "human" },
    createdAt: "2026-11-24T11:57:00.000Z",
    ...fields,
  };
}

function sentence(fields: Partial<ActivityEvent>): string {
  const { container } = render(<ActivityLine event={event(fields)} now={NOW} />);
  const text = container.textContent;
  return text.replace(/\s*·.*$/, "");
}

describe("ActivityLine: the sentences (WS-119 test 1)", () => {
  it.each([
    [
      { type: "created", newValue: { key: "OPA-1", column: column("To do") } },
      "created the task in To do",
    ],
    [
      { type: "created", newValue: { key: "OPA-1", column: null } },
      "created the task in the backlog",
    ],
    [{ field: "title", oldValue: "Old", newValue: "New" }, "changed the title from “Old” to “New”"],
    [{ field: "type", oldValue: "task", newValue: "bug" }, "changed the type from Task to Bug"],
    [
      { field: "priority", oldValue: "none", newValue: "urgent" },
      "changed the priority from None to Urgent",
    ],
    [{ field: "severity", oldValue: null, newValue: "high" }, "set the severity to High"],
    [{ field: "severity", oldValue: "high", newValue: null }, "cleared the severity"],
    [
      { field: "dueDate", oldValue: null, newValue: "2030-06-10" },
      "set the due date to Jun 10, 2030",
    ],
    [{ field: "dueDate", oldValue: "2030-06-10", newValue: null }, "cleared the due date"],
    [
      { field: "dueDate", oldValue: "2030-06-10", newValue: "2030-07-01" },
      "changed the due date from Jun 10, 2030 to Jul 1, 2030",
    ],
    [{ field: "assigneeAccountId", oldValue: null, newValue: ada }, "assigned it to Ada Lovelace"],
    [{ field: "assigneeAccountId", oldValue: ada, newValue: null }, "unassigned Ada Lovelace"],
    [
      { field: "assigneeAccountId", oldValue: ada, newValue: bot },
      "changed the assignee from Ada Lovelace to QA BotAgent",
    ],
    [
      { field: "assigneeTeamId", oldValue: null, newValue: team("Frontend") },
      "assigned it to the team Frontend",
    ],
    [
      { field: "assigneeTeamId", oldValue: team(null), newValue: null },
      "removed the team a deleted team",
    ],
    [{ field: "epicId", oldValue: null, newValue: team("Launch") }, "put it in the epic Launch"],
    [
      { field: "epicId", oldValue: team("Launch"), newValue: null },
      "took it out of the epic Launch",
    ],
    [
      {
        field: "labels",
        oldValue: [
          { id: "a", name: "red" },
          { id: "b", name: "blue" },
        ],
        newValue: [
          { id: "b", name: "blue" },
          { id: "c", name: "green" },
        ],
      },
      "added the label green and removed the label red",
    ],
    [
      {
        field: "labels",
        oldValue: [],
        newValue: [
          { id: "a", name: "red" },
          { id: "b", name: "blue" },
        ],
      },
      "added the labels red and blue",
    ],
    [
      { type: "moved", oldValue: { column: column("To do") }, newValue: { column: null } },
      "moved it from To do to the backlog",
    ],
    [
      { type: "moved", oldValue: { column: column(null) }, newValue: { column: column("Done") } },
      "moved it from a deleted column to Done",
    ],
    [{ type: "deleted" }, "deleted the task"],
    [{ type: "restored" }, "restored the task"],
    [
      { type: "reported_again", newValue: { reportId: "r", occurrences: 3 } },
      "reported it again (3 reports in all)",
    ],
    [{ field: "estimate", oldValue: 1, newValue: 2 }, "changed the estimate"],
    [{ field: "priority", oldValue: 7, newValue: { odd: true } }, "changed the priority"],
  ] as [Partial<ActivityEvent>, string][])("%o reads “%s”", (fields, text) => {
    expect(sentence(fields)).toBe(`Ada Lovelace ${text}`);
  });

  it.each([
    [{ field: "storyPoints", oldValue: 3, newValue: 5 }, "changed the story points from 3 to 5"],
    [
      { field: "storyPoints", oldValue: null, newValue: 0.5 },
      "changed the story points from none to 0.5",
    ],
    [
      { field: "storyPoints", oldValue: 8, newValue: null },
      "changed the story points from 8 to none",
    ],
    [{ field: "storyPoints", oldValue: "3", newValue: 5 }, "changed the story points"],
  ] as [Partial<ActivityEvent>, string][])(
    "story points (WS-139 test 13): %o reads “%s”",
    (fields, text) => {
      expect(sentence(fields)).toBe(`Ada Lovelace ${text}`);
    },
  );

  it.each([
    [{ field: "assigneeTeamId", oldValue: 1, newValue: 2 }, "changed the team"],
    [{ field: "assigneeAccountId", oldValue: 1, newValue: 2 }, "changed the assignee"],
    [{ field: "epicId", oldValue: 1, newValue: 2 }, "changed the epic"],
    [{ field: "parentId", oldValue: 1, newValue: 2 }, "changed the parent"],
    [{ field: "sprintId", oldValue: 1, newValue: 2 }, "changed the sprint"],
    [{ field: "labels", oldValue: 1, newValue: 2 }, "changed the labels"],
  ] as [Partial<ActivityEvent>, string][])(
    "names a change it cannot read by the field's label (WS-167 test 7): %o reads “%s”",
    (fields, text) => {
      expect(sentence(fields)).toBe(`Ada Lovelace ${text}`);
    },
  );

  it("names an agent with its badge, and Symdeck when no account acted", () => {
    expect(sentence({ type: "deleted", actor: { ...bot, kind: "agent" } })).toBe(
      "QA BotAgent deleted the task",
    );
    expect(sentence({ type: "deleted", actor: null })).toBe("Symdeck deleted the task");
  });
});

describe("ActivityLine: the description (WS-119 test 2)", () => {
  it("says it changed, and shows both texts as plain text with Show changes", async () => {
    const user = userEvent.setup();
    render(
      <ActivityLine
        event={event({ field: "description", oldValue: "Old *text*", newValue: "New text" })}
        now={NOW}
      />,
    );

    expect(screen.getByText(/changed the description/)).toBeVisible();
    expect(screen.queryByText("Old *text*")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Show changes" }));
    expect(screen.getByText("Old *text*")).toBeVisible();
    expect(screen.getByText("New text")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Hide changes" }));
    expect(screen.queryByText("New text")).not.toBeInTheDocument();
  });
});

describe("relativeTime (WS-119 test 3)", () => {
  it.each([
    ["2026-11-24T11:59:40.000Z", "just now"],
    ["2026-11-24T11:57:00.000Z", "3 minutes ago"],
    ["2026-11-24T09:00:00.000Z", "3 hours ago"],
    ["2026-11-22T12:00:00.000Z", "2 days ago"],
  ])("%s is %s", (at, text) => {
    expect(relativeTime(new Date(at), NOW)).toBe(text);
  });

  it("gives the date after 30 days", () => {
    const at = new Date("2026-09-01T12:00:00.000Z");
    expect(relativeTime(at, NOW)).toBe(new Intl.DateTimeFormat("en").format(at));
  });

  it("puts the exact time in a time element", () => {
    const { container } = render(<ActivityLine event={event({ type: "deleted" })} now={NOW} />);
    const time = container.querySelector("time");
    expect(time).toHaveAttribute("datetime", "2026-11-24T11:57:00.000Z");
    expect(time).toHaveAttribute("title", formatTimestamp("en", "2026-11-24T11:57:00.000Z"));
    expect(time).toHaveTextContent("3 minutes ago");
  });
});

describe("ActivityLine: links (WS-134 test 14)", () => {
  const other = { id: "88888888-8888-4888-8888-888888888888", key: "API-3" };
  const link = (type: string, direction: string, task: unknown = other) => ({
    type,
    direction,
    task,
  });

  it.each([
    ["blocks", "outgoing", "blocks"],
    ["blocks", "incoming", "is blocked by"],
    ["duplicates", "outgoing", "duplicates"],
    ["duplicates", "incoming", "is duplicated by"],
    ["regression_of", "outgoing", "is a regression of"],
    ["regression_of", "incoming", "has regression"],
    ["relates_to", "outgoing", "relates to"],
  ])("%s %s reads “%s”, added and removed", (type, direction, reading) => {
    expect(sentence({ type: "linked", newValue: link(type, direction) })).toBe(
      `Ada Lovelace linked this task: ${reading} API-3`,
    );
    expect(sentence({ type: "unlinked", oldValue: link(type, direction) })).toBe(
      `Ada Lovelace removed the link: ${reading} API-3`,
    );
  });

  it("links the other task's key", () => {
    render(
      <ActivityLine
        event={event({ type: "linked", newValue: link("blocks", "outgoing") })}
        now={NOW}
      />,
    );
    expect(screen.getByRole("link", { name: "API-3" })).toHaveAttribute(
      "href",
      "/projects/API/tasks/API-3",
    );
  });

  it("names a task out of reach, and reads an unknown shape plainly", () => {
    expect(sentence({ type: "linked", newValue: link("blocks", "outgoing", null) })).toBe(
      "Ada Lovelace linked this task: blocks a task in another project",
    );
    expect(sentence({ type: "unlinked", oldValue: { odd: true } })).toBe(
      "Ada Lovelace removed a link",
    );
    expect(sentence({ type: "linked", newValue: null })).toBe("Ada Lovelace added a link");
  });
});

// The sentences of a parent change (WS-135 test 9).

describe("ActivityLine: a parent change (WS-135)", () => {
  const task = (name: string | null) => ({ id: "aaaaaaaa-aaaa-4aaa-8aaa-000000000009", name });

  it.each([
    [{ field: "parentId", oldValue: null, newValue: task("OPA-1") }, "made it a sub-task of OPA-1"],
    [{ field: "parentId", oldValue: task("OPA-1"), newValue: null }, "removed it from OPA-1"],
    [
      { field: "parentId", oldValue: task("OPA-1"), newValue: task("OPA-4") },
      "moved it from OPA-1 to OPA-4",
    ],
    [
      { field: "parentId", oldValue: null, newValue: task(null) },
      "made it a sub-task of a deleted task",
    ],
  ] as const)("%j", (fields, words) => {
    expect(sentence(fields)).toContain(words);
  });
});

describe("ActivityLine: the sprint (WS-143 test 5)", () => {
  const sprint = (name: string | null) => ({ id: "bbbb0000-0000-4000-8000-000000000004", name });

  it.each([
    [
      { field: "sprintId", oldValue: null, newValue: sprint("Sprint 4") },
      "put it in the sprint Sprint 4",
    ],
    [
      { field: "sprintId", oldValue: sprint("Sprint 4"), newValue: null },
      "took it out of the sprint Sprint 4",
    ],
    [
      { field: "sprintId", oldValue: sprint("Sprint 4"), newValue: sprint("Sprint 5") },
      "changed the sprint from Sprint 4 to Sprint 5",
    ],
    [
      { field: "sprintId", oldValue: sprint(null), newValue: null },
      "took it out of the sprint a deleted sprint",
    ],
    [
      { field: "sprintId", oldValue: sprint(null), newValue: sprint("Sprint 5") },
      "changed the sprint from a deleted sprint to Sprint 5",
    ],
  ] as [Partial<ActivityEvent>, string][])("%o reads “%s”", (fields, text) => {
    expect(sentence(fields)).toBe(`Ada Lovelace ${text}`);
  });
});

// WI-185: the same sentences in the reader's interface language (WS-185 tests 1 to 4).

function linePt(fields: Partial<ActivityEvent>, language: InterfaceLanguage = "pt-PT") {
  return render(
    <InterfaceLanguageProvider language={language}>
      <ActivityLine event={event(fields)} now={NOW} />
    </InterfaceLanguageProvider>,
  );
}

function sentencePt(fields: Partial<ActivityEvent>): string {
  return linePt(fields).container.textContent.replace(/\s*·.*$/, "");
}

describe("ActivityLine in Portuguese (WS-185 test 1)", () => {
  const task = (name: string | null) => ({ id: "aaaaaaaa-aaaa-4aaa-8aaa-000000000009", name });
  const other = { id: "88888888-8888-4888-8888-888888888888", key: "API-3" };
  const due = (date: string) => formatCalendarDate("pt-PT", date);

  it.each([
    [{ type: "created", newValue: { key: "OPA-1" } }, "criou a tarefa"],
    [{ type: "created", newValue: { column: column("To do") } }, "criou a tarefa em To do"],
    [{ type: "created", newValue: { column: null } }, "criou a tarefa no backlog"],
    [
      { type: "created", newValue: { column: column(null) } },
      "criou a tarefa numa coluna eliminada",
    ],
    [{ type: "moved", oldValue: null, newValue: null }, "moveu-a"],
    [
      {
        type: "moved",
        oldValue: { column: column("To do") },
        newValue: { column: column("Done") },
      },
      "moveu-a de To do para Done",
    ],
    [
      { type: "moved", oldValue: { column: column("To do") }, newValue: { column: null } },
      "moveu-a de To do para o backlog",
    ],
    [
      { type: "moved", oldValue: { column: column("To do") }, newValue: { column: column(null) } },
      "moveu-a de To do para uma coluna eliminada",
    ],
    [
      { type: "moved", oldValue: { column: null }, newValue: { column: column("Done") } },
      "moveu-a do backlog para Done",
    ],
    [
      { type: "moved", oldValue: { column: null }, newValue: { column: null } },
      "moveu-a do backlog para o backlog",
    ],
    [
      { type: "moved", oldValue: { column: null }, newValue: { column: column(null) } },
      "moveu-a do backlog para uma coluna eliminada",
    ],
    [
      { type: "moved", oldValue: { column: column(null) }, newValue: { column: column("Done") } },
      "moveu-a de uma coluna eliminada para Done",
    ],
    [
      { type: "moved", oldValue: { column: column(null) }, newValue: { column: null } },
      "moveu-a de uma coluna eliminada para o backlog",
    ],
    [
      { type: "moved", oldValue: { column: column(null) }, newValue: { column: column(null) } },
      "moveu-a de uma coluna eliminada para uma coluna eliminada",
    ],
    [{ type: "deleted" }, "eliminou a tarefa"],
    [{ type: "restored" }, "restaurou a tarefa"],
    [{ type: "reported_again", newValue: null }, "voltou a reportá-la"],
    [
      { type: "reported_again", newValue: { reportId: "r", occurrences: 3 } },
      "voltou a reportá-la (3 relatórios no total)",
    ],
    [
      { type: "reported_again", newValue: { reportId: "r", occurrences: 1 } },
      "voltou a reportá-la (1 relatório no total)",
    ],
    [{ field: "title", oldValue: "Old", newValue: "New" }, "alterou o título de “Old” para “New”"],
    [{ field: "type", oldValue: "task", newValue: "bug" }, "alterou o tipo de Tarefa para Erro"],
    [
      { field: "priority", oldValue: "none", newValue: "urgent" },
      "alterou a prioridade de Nenhuma para Urgente",
    ],
    [{ field: "severity", oldValue: null, newValue: "high" }, "definiu a gravidade como Alta"],
    [{ field: "severity", oldValue: "high", newValue: null }, "removeu a gravidade"],
    [
      { field: "severity", oldValue: "low", newValue: "critical" },
      "alterou a gravidade de Baixa para Crítica",
    ],
    [
      { field: "dueDate", oldValue: null, newValue: "2030-06-10" },
      `definiu o prazo para ${due("2030-06-10")}`,
    ],
    [{ field: "dueDate", oldValue: "2030-06-10", newValue: null }, "removeu o prazo"],
    [
      { field: "dueDate", oldValue: "2030-06-10", newValue: "2030-07-01" },
      `alterou o prazo de ${due("2030-06-10")} para ${due("2030-07-01")}`,
    ],
    [
      { field: "storyPoints", oldValue: null, newValue: 0.5 },
      "alterou os pontos de história de nenhum para 0,5",
    ],
    [
      { field: "storyPoints", oldValue: 8, newValue: null },
      "alterou os pontos de história de 8 para nenhum",
    ],
    [{ field: "assigneeAccountId", oldValue: null, newValue: ada }, "atribuiu-a a Ada Lovelace"],
    [
      { field: "assigneeAccountId", oldValue: ada, newValue: null },
      "retirou a atribuição a Ada Lovelace",
    ],
    [
      { field: "assigneeAccountId", oldValue: ada, newValue: bot },
      "alterou o responsável de Ada Lovelace para QA BotAgente",
    ],
    [
      { field: "assigneeTeamId", oldValue: null, newValue: team("Frontend") },
      "atribuiu-a à equipa Frontend",
    ],
    [
      { field: "assigneeTeamId", oldValue: null, newValue: team(null) },
      "atribuiu-a a uma equipa eliminada",
    ],
    [
      { field: "assigneeTeamId", oldValue: team("Frontend"), newValue: null },
      "removeu a equipa Frontend",
    ],
    [
      { field: "assigneeTeamId", oldValue: team(null), newValue: null },
      "removeu uma equipa eliminada",
    ],
    [
      { field: "assigneeTeamId", oldValue: team(null), newValue: team("API") },
      "alterou a equipa de uma equipa eliminada para API",
    ],
    [{ field: "epicId", oldValue: null, newValue: team("Launch") }, "colocou-a no épico Launch"],
    [{ field: "epicId", oldValue: null, newValue: team(null) }, "colocou-a num épico eliminado"],
    [{ field: "epicId", oldValue: team("Launch"), newValue: null }, "retirou-a do épico Launch"],
    [{ field: "epicId", oldValue: team(null), newValue: null }, "retirou-a de um épico eliminado"],
    [
      { field: "epicId", oldValue: team("Launch"), newValue: team(null) },
      "alterou o épico de Launch para um épico eliminado",
    ],
    [
      { field: "sprintId", oldValue: null, newValue: team("Sprint 4") },
      "colocou-a no sprint Sprint 4",
    ],
    [{ field: "sprintId", oldValue: null, newValue: team(null) }, "colocou-a num sprint eliminado"],
    [
      { field: "sprintId", oldValue: team("Sprint 4"), newValue: null },
      "retirou-a do sprint Sprint 4",
    ],
    [
      { field: "sprintId", oldValue: team(null), newValue: null },
      "retirou-a de um sprint eliminado",
    ],
    [
      { field: "sprintId", oldValue: team(null), newValue: team("Sprint 5") },
      "alterou o sprint de um sprint eliminado para Sprint 5",
    ],
    [{ field: "parentId", oldValue: null, newValue: task("OPA-1") }, "tornou-a subtarefa de OPA-1"],
    [
      { field: "parentId", oldValue: null, newValue: task(null) },
      "tornou-a subtarefa de uma tarefa eliminada",
    ],
    [
      { field: "parentId", oldValue: task("OPA-1"), newValue: null },
      "retirou-a da tarefa-mãe OPA-1",
    ],
    [
      { field: "parentId", oldValue: task(null), newValue: null },
      "retirou-a de uma tarefa-mãe eliminada",
    ],
    [
      { field: "parentId", oldValue: task("OPA-1"), newValue: task("OPA-4") },
      "alterou a tarefa-mãe de OPA-1 para OPA-4",
    ],
    [
      {
        field: "labels",
        oldValue: [{ id: "a", name: "red" }],
        newValue: [{ id: "c", name: "green" }],
      },
      "adicionou a etiqueta green e removeu a etiqueta red",
    ],
    [
      {
        field: "labels",
        oldValue: [
          { id: "a", name: "red" },
          { id: "b", name: "blue" },
          { id: "c", name: "green" },
        ],
        newValue: [],
      },
      "removeu as etiquetas red, blue e green",
    ],
    [{ field: "title", oldValue: 1, newValue: 2 }, "alterou o título"],
    [{ field: "type", oldValue: 1, newValue: 2 }, "alterou o tipo"],
    [{ field: "severity", oldValue: 1, newValue: 2 }, "alterou a gravidade"],
    [{ field: "priority", oldValue: 7, newValue: { odd: true } }, "alterou a prioridade"],
    [{ field: "dueDate", oldValue: 1, newValue: 2 }, "alterou o prazo"],
    [{ field: "storyPoints", oldValue: "3", newValue: 5 }, "alterou os pontos de história"],
    [{ field: "assigneeTeamId", oldValue: 1, newValue: 2 }, "alterou a equipa"],
    [{ field: "assigneeAccountId", oldValue: 1, newValue: 2 }, "alterou o responsável"],
    [{ field: "epicId", oldValue: 1, newValue: 2 }, "alterou o épico"],
    [{ field: "parentId", oldValue: 1, newValue: 2 }, "alterou a tarefa-mãe"],
    [{ field: "sprintId", oldValue: 1, newValue: 2 }, "alterou o sprint"],
    [{ field: "labels", oldValue: 1, newValue: 2 }, "alterou as etiquetas"],
    [{ field: "estimate", oldValue: 1, newValue: 2 }, "alterou o campo estimate"],
    [
      { type: "linked", newValue: { type: "blocks", direction: "incoming", task: other } },
      "ligou esta tarefa: é bloqueada por API-3",
    ],
    [
      { type: "unlinked", oldValue: { type: "relates_to", direction: "incoming", task: other } },
      "removeu a ligação: relaciona-se com API-3",
    ],
    [
      { type: "linked", newValue: { type: "duplicates", direction: "outgoing", task: null } },
      "ligou esta tarefa: duplica uma tarefa de outro projeto",
    ],
    [{ type: "linked", newValue: null }, "adicionou uma ligação"],
    [{ type: "unlinked", oldValue: { odd: true } }, "removeu uma ligação"],
  ] as [Partial<ActivityEvent>, string][])("%o reads “%s”", (fields, text) => {
    expect(sentencePt(fields)).toBe(`Ada Lovelace ${text}`);
  });

  it("names an agent with its Portuguese badge, and Symdeck when no account acted", () => {
    expect(sentencePt({ type: "deleted", actor: { ...bot, kind: "agent" } })).toBe(
      "QA BotAgente eliminou a tarefa",
    );
    expect(sentencePt({ type: "deleted", actor: null })).toBe("Symdeck eliminou a tarefa");
  });

  it("says the description changed, with its buttons in Portuguese", async () => {
    const user = userEvent.setup();
    linePt({ field: "description", oldValue: "Old *text*", newValue: "New text" });

    expect(screen.getByText(/alterou a descrição/)).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Mostrar alterações" }));
    expect(screen.getByText("Antes")).toBeVisible();
    expect(screen.getByText("Depois")).toBeVisible();
    expect(screen.getByText("Old *text*")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Ocultar alterações" }));
    expect(screen.queryByText("New text")).not.toBeInTheDocument();
  });

  it("links the other task's key inside the Portuguese sentence", () => {
    linePt({ type: "linked", newValue: { type: "blocks", direction: "outgoing", task: other } });
    expect(screen.getByRole("link", { name: "API-3" })).toHaveAttribute(
      "href",
      "/projects/API/tasks/API-3",
    );
  });
});

describe("ActivityLine: stored text stays stored (WS-185 test 2)", () => {
  it.each(["en", "pt-PT"] as const)(
    "in %s, a stored value is never read for places",
    (language) => {
      const { container } = linePt(
        {
          field: "title",
          oldValue: "Fix {actor} and {time}",
          newValue: "Tarefa {action}",
        },
        language,
      );
      expect(container).toHaveTextContent("“Fix {actor} and {time}”");
      expect(container).toHaveTextContent("“Tarefa {action}”");
    },
  );

  it("keeps a column, a team and a label as stored in Portuguese", () => {
    expect(
      sentencePt({
        type: "moved",
        oldValue: { column: column("In progress") },
        newValue: { column: column("Done") },
      }),
    ).toBe("Ada Lovelace moveu-a de In progress para Done");
    expect(
      sentencePt({ field: "assigneeTeamId", oldValue: null, newValue: team("Backlog team") }),
    ).toBe("Ada Lovelace atribuiu-a à equipa Backlog team");
    expect(
      sentencePt({ field: "labels", oldValue: [], newValue: [{ id: "a", name: "needs review" }] }),
    ).toBe("Ada Lovelace adicionou a etiqueta needs review");
  });

  it("writes story points in the reader's number format", () => {
    expect(sentencePt({ field: "storyPoints", oldValue: 1.5, newValue: 0.5 })).toBe(
      "Ada Lovelace alterou os pontos de história de 1,5 para 0,5",
    );
  });
});

describe("the time in the reader's language (WS-185 test 3)", () => {
  it("is English by default and Portuguese when asked", () => {
    const at = new Date("2026-11-24T11:57:00.000Z");
    expect(relativeTime(at, NOW)).toBe("3 minutes ago");
    expect(relativeTime(at, NOW, "pt-PT")).toBe(formatRelativeTime("pt-PT", at, NOW));
    expect(relativeTime(new Date("2026-11-24T11:59:40.000Z"), NOW, "pt-PT")).toBe("agora mesmo");
  });

  it("puts the Portuguese relative time and full time in the time element", () => {
    const { container } = linePt({ type: "deleted" });
    const time = container.querySelector("time");
    const at = new Date("2026-11-24T11:57:00.000Z");
    expect(time).toHaveAttribute("title", formatTimestamp("pt-PT", at));
    expect(time).toHaveTextContent(formatRelativeTime("pt-PT", at, NOW));
  });
});

describe("switching language (WS-185 test 4)", () => {
  it("rebuilds a line already on the page", () => {
    const fields = {
      type: "moved",
      oldValue: { column: column("To do") },
      newValue: { column: null },
    } as const;
    const { container, rerender } = render(
      <InterfaceLanguageProvider language="en">
        <ActivityLine event={event(fields)} now={NOW} />
      </InterfaceLanguageProvider>,
    );
    expect(container).toHaveTextContent("Ada Lovelace moved it from To do to the backlog");

    rerender(
      <InterfaceLanguageProvider language="pt-PT">
        <ActivityLine event={event(fields)} now={NOW} />
      </InterfaceLanguageProvider>,
    );
    expect(container).toHaveTextContent("Ada Lovelace moveu-a de To do para o backlog");
    expect(container.querySelector("time")).toHaveTextContent(
      formatRelativeTime("pt-PT", new Date("2026-11-24T11:57:00.000Z"), NOW),
    );
  });
});
