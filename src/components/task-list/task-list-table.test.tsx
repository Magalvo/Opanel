import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { InterfaceLanguageProvider } from "@/components/interface-language";
import { formatCalendarDate, formatRelativeTime, formatTimestamp } from "@/lib/i18n";
import type { TaskListItem, TaskSort } from "@/lib/schemas/tasks";

import { TaskListTable } from "./task-list-table";
import { doing, done, item, ops, todo } from "./test-data";

// The table of the list view (WS-130 section 4, tests 5 and 6).

const NOW = new Date("2026-11-25T12:00:00.000Z");
const TODAY = "2026-11-25";

const team = { id: "77777777-7777-4777-8777-777777777777", name: "Frontend" };
const ada = { id: "66666666-6666-4666-8666-666666666666", name: "Ada Lovelace", active: true };

function renderTable(items: TaskListItem[], sort: TaskSort = "-updated", onSort = vi.fn()) {
  render(<TaskListTable items={items} sort={sort} onSort={onSort} today={TODAY} now={NOW} />);
  return { onSort, user: userEvent.setup() };
}

/** The table's rows below the header. */
function bodyRows(): HTMLElement[] {
  return screen.getAllByRole("row").slice(1);
}

/** The first row below the header. */
function firstRow(): HTMLElement {
  const [row] = bodyRows();
  if (row === undefined) throw new Error("no row");
  return row;
}

function cells(row: HTMLElement): string[] {
  return within(row)
    .getAllByRole("cell")
    .map((cell) => cell.textContent);
}

describe("TaskListTable: the rows (WS-130 test 5)", () => {
  it("shows each column of a row, the key linking to the task's page", () => {
    renderTable([
      item(7, doing, {
        type: "bug",
        title: "Login fails",
        priority: "high",
        assignee: ada,
        dueDate: "2026-12-01",
        updatedAt: "2026-11-25T09:00:00.000Z",
      }),
    ]);

    const table = screen.getByRole("table", { name: "Tasks" });
    expect(
      within(table)
        .getAllByRole("columnheader")
        .map((header) => header.textContent),
    ).toEqual([
      "Key",
      "Title",
      "Type",
      "Status",
      "Sprint",
      "Priority",
      "Assignee",
      "Due",
      "Points",
      "Updated",
    ]);
    const row = firstRow();
    expect(cells(row)).toEqual([
      "OPA-7",
      "Login fails",
      "Bug",
      "In progress",
      "",
      "High",
      "ALAda Lovelace",
      "Due Dec 1, 2026",
      "",
      "3 hours ago",
    ]);
    expect(within(row).getByRole("link", { name: "OPA-7" })).toHaveAttribute(
      "href",
      "/projects/OPA/tasks/OPA-7",
    );
    expect(within(row).getByText("3 hours ago")).toHaveAttribute(
      "datetime",
      "2026-11-25T09:00:00.000Z",
    );
  });

  it("says Backlog for a task with no column, and links another project's task", () => {
    renderTable([item(3, null, {}, ops)]);

    const row = firstRow();
    expect(cells(row)[3]).toBe("Backlog");
    expect(within(row).getByRole("link", { name: "OPS-3" })).toHaveAttribute(
      "href",
      "/projects/OPS/tasks/OPS-3",
    );
  });

  it("names the person, else the team, else Unassigned, and an inactive person", () => {
    renderTable([
      item(1, todo, { assignee: ada, assigneeTeam: team }),
      item(2, todo, { assigneeTeam: team }),
      item(3, todo),
      item(4, todo, { assignee: { ...ada, active: false } }),
    ]);

    const rows = bodyRows();
    expect(rows.map((row) => cells(row)[6])).toEqual([
      "ALAda Lovelace",
      "Frontend",
      "Unassigned",
      "ALAda Lovelace (inactive)",
    ]);
    expect(rows[0]?.querySelector("[data-avatar]")).toHaveClass("bg-avatar-1", "text-avatar-fg");
    expect(rows[1]?.querySelector("[data-avatar]")).toBeNull();
    expect(rows[2]?.querySelector("[data-avatar]")).toBeNull();
    expect(rows[3]?.querySelector("[data-avatar]")).toHaveTextContent("AL");
  });

  it("says overdue in text, but never for a done task, and in the backlog too", () => {
    renderTable([
      item(1, todo, { dueDate: "2026-11-24" }),
      item(2, done, { dueDate: "2026-11-24" }),
      item(3, null, { dueDate: "2026-11-24" }),
      item(4, todo, { dueDate: "2026-11-25" }),
      item(5, todo),
    ]);

    const rows = bodyRows();
    expect(rows.map((row) => cells(row)[7])).toEqual([
      "Overdue, due Nov 24, 2026",
      "Due Nov 24, 2026",
      "Overdue, due Nov 24, 2026",
      "Due Nov 25, 2026",
      "",
    ]);
  });
});

describe("TaskListTable: sorting (WS-130 test 6)", () => {
  it("marks only the sorted header, with its direction", () => {
    renderTable([item(1, todo)], "-priority");

    const headers = screen.getAllByRole("columnheader");
    expect(headers.map((header) => header.getAttribute("aria-sort"))).toEqual([
      null,
      null,
      null,
      null,
      null,
      "descending",
      null,
      null,
      null,
      null,
    ]);
  });

  it("has a sort button only on the six sortable headers", () => {
    renderTable([item(1, todo)]);

    expect(
      screen.getAllByRole("button", { name: /^Sort by / }).map((button) => button.textContent),
    ).toEqual(["Key", "Title", "Priority", "Due", "Points", "Updated"]);
  });

  it("sorts an unsorted header ascending, and reverses the sorted one", async () => {
    const { user, onSort } = renderTable([item(1, todo)], "title");

    await user.click(screen.getByRole("button", { name: "Sort by Key" }));
    expect(onSort).toHaveBeenLastCalledWith("key");

    await user.click(screen.getByRole("button", { name: "Sort by Title" }));
    expect(onSort).toHaveBeenLastCalledWith("-title");

    await user.click(screen.getByRole("button", { name: "Sort by Due" }));
    expect(onSort).toHaveBeenLastCalledWith("dueDate");
  });

  it("starts Updated descending, newest first", async () => {
    const { user, onSort } = renderTable([item(1, todo)], "key");

    await user.click(screen.getByRole("button", { name: "Sort by Updated" }));
    expect(onSort).toHaveBeenLastCalledWith("-updated");
  });

  it("reverses the default order from the Updated header", async () => {
    const { user, onSort } = renderTable([item(1, todo)], "-updated");

    expect(screen.getAllByRole("columnheader")[9]).toHaveAttribute("aria-sort", "descending");
    await user.click(screen.getByRole("button", { name: "Sort by Updated" }));
    expect(onSort).toHaveBeenLastCalledWith("updated");
  });

  it("marks no header when the order is by creation, from a link", () => {
    renderTable([item(1, todo)], "created");

    expect(
      screen.getAllByRole("columnheader").filter((header) => header.hasAttribute("aria-sort")),
    ).toEqual([]);
  });
});

describe("TaskListTable: story points (WS-139 test 12)", () => {
  it("shows a task's points in the Points column, empty without", () => {
    renderTable([
      item(1, todo, { storyPoints: 3 }),
      item(2, todo, { storyPoints: 0.5 }),
      item(3, todo),
    ]);

    expect(bodyRows().map((row) => cells(row)[8])).toEqual(["3", "0.5", ""]);
  });

  it("sorts by storyPoints from the Points header, ascending first, then reversed", async () => {
    const { user, onSort } = renderTable([item(1, todo)], "key");

    await user.click(screen.getByRole("button", { name: "Sort by Points" }));
    expect(onSort).toHaveBeenLastCalledWith("storyPoints");
  });

  it("marks the Points header when the order is by points, and reverses it", async () => {
    const { user, onSort } = renderTable([item(1, todo)], "storyPoints");

    expect(screen.getAllByRole("columnheader")[8]).toHaveAttribute("aria-sort", "ascending");
    await user.click(screen.getByRole("button", { name: "Sort by Points" }));
    expect(onSort).toHaveBeenLastCalledWith("-storyPoints");
  });
});

describe("TaskListTable: the sprint (WS-143 test 8)", () => {
  it("shows the sprint's name after the status, empty for none, and does not sort by it", () => {
    renderTable([
      item(1, todo, {
        sprint: { id: "bbbb0000-0000-4000-8000-000000000004", name: "Sprint 4", state: "active" },
      }),
      item(2, null),
    ]);

    expect(bodyRows().map((row) => cells(row)[4])).toEqual(["Sprint 4", ""]);
    expect(screen.getByRole("columnheader", { name: "Sprint" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Sort by Sprint" })).not.toBeInTheDocument();
  });
});

// WS-183 test 4: the table in the reader's interface language; stored text stays stored.
describe("TaskListTable in Portuguese (WS-183 test 4)", () => {
  function renderPortuguese(items: TaskListItem[], onSort = vi.fn()) {
    render(
      <InterfaceLanguageProvider language="pt-PT">
        <TaskListTable items={items} sort="-updated" onSort={onSort} today={TODAY} now={NOW} />
      </InterfaceLanguageProvider>,
    );
    return { onSort, user: userEvent.setup() };
  }

  it("writes the app's words in Portuguese and the stored names as stored", async () => {
    const updatedAt = "2026-11-25T09:00:00.000Z";
    const { user, onSort } = renderPortuguese([
      item(7, todo, {
        type: "bug",
        title: "Login fails",
        priority: "high",
        dueDate: "2026-12-01",
        updatedAt,
      }),
      item(8, null, { type: "story", priority: "none", assignee: { ...ada, active: false } }),
    ]);

    const table = screen.getByRole("table", { name: "Tarefas" });
    expect(
      within(table)
        .getAllByRole("columnheader")
        .map((header) => header.textContent),
    ).toEqual([
      "Chave",
      "Título",
      "Tipo",
      "Estado",
      "Sprint",
      "Prioridade",
      "Responsável",
      "Prazo",
      "Pontos",
      "Última atualização",
    ]);
    const [first, second] = bodyRows();
    if (first === undefined || second === undefined) throw new Error("two rows");
    const ago = formatRelativeTime("pt-PT", new Date(updatedAt), NOW);
    expect(cells(first)).toEqual([
      "OPA-7",
      "Login fails",
      "Erro",
      "To do",
      "",
      "Alta",
      "Sem responsável",
      `Prazo: ${formatCalendarDate("pt-PT", "2026-12-01")}`,
      "",
      ago,
    ]);
    expect(within(first).getByText(ago)).toHaveAttribute(
      "title",
      formatTimestamp("pt-PT", updatedAt),
    );
    expect(cells(second).slice(2, 7)).toEqual([
      "História",
      "Backlog",
      "",
      "Nenhuma",
      "ALAda Lovelace (conta inativa)",
    ]);

    await user.click(within(table).getByRole("button", { name: "Ordenar por Prioridade" }));
    expect(onSort).toHaveBeenCalledWith("priority");
  });

  it("writes half a point as 0,5 in the Points column (WS-202 test 3)", () => {
    renderPortuguese([item(1, todo, { storyPoints: 0.5 }), item(2, todo, { storyPoints: 3 })]);

    expect(bodyRows().map((row) => cells(row)[8])).toEqual(["0,5", "3"]);
  });
});
