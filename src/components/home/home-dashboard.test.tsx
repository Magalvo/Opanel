import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import HomePage from "@/app/(app)/page";
import { opa, page, QA_BOT } from "@/components/board/test-data";
import { InterfaceLanguageProvider } from "@/components/interface-language";
import { calls, hold, installFetch, on, problem } from "@/components/fake-api";
import { item, OPS_ID, todo } from "@/components/task-list/test-data";
import { formatCalendarDate } from "@/lib/i18n";
import type { Project } from "@/lib/schemas/projects";

import { HomeDashboard } from "./home-dashboard";
import { readableText } from "./readable-text";

// The home dashboard (WS-173 tests 2 to 6). Today is frozen so overdue is a known day.

const YESTERDAY = "2026-12-04";
const OPEN = "GET /api/v1/tasks?limit=100&sort=-updated&done=false&assigneeAccountId=me";
const OVERDUE =
  "GET /api/v1/tasks?limit=100&sort=dueDate&done=false&assigneeAccountId=me&dueTo=" + YESTERDAY;
const BUGS =
  "GET /api/v1/tasks?limit=100&sort=-created&type=bug&done=false&assigneeAccountId=none&reporterKind=agent";
const PROJECTS = "GET /api/v1/projects?limit=100";

const ADA = {
  id: "55555555-5555-4555-8555-555555555555",
  name: "Ada Lovelace",
  kind: "human",
} as const;

function paths(): string[] {
  return calls("GET").map(([url]) => url);
}

/** The count is a HomeCount, read as its number; the words sit outside it (WS-173, WS-170). */
function expectCount(region: HTMLElement, value: string, words: string): void {
  const counts = region.querySelectorAll("[data-home-count]");
  expect(counts).toHaveLength(1);
  const [count] = counts;
  if (count === undefined) return;
  expect(readableText(count)).toBe(value);
  const line = count.closest("p");
  expect(line).not.toBeNull();
  if (line === null) return;
  expect(readableText(line)).toBe(`${value} ${words}`);
}

function answer(urls: Record<string, () => Response> = {}): void {
  on(OPEN, urls[OPEN] ?? page([]));
  on(OVERDUE, urls[OVERDUE] ?? page([]));
  on(BUGS, urls[BUGS] ?? page([]));
  on(PROJECTS, urls[PROJECTS] ?? page([]));
}

function openTask(number: number) {
  return item(number, todo, { reporter: ADA });
}

beforeEach(() => {
  installFetch();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 5, 12, 0));
});

describe("open tasks (WS-173 test 2)", () => {
  it("lists five of the six, counts six, and links to that filter", async () => {
    answer({ [OPEN]: page([1, 2, 3, 4, 5, 6].map(openTask)) });
    render(<HomePage />);

    const open = await screen.findByRole("region", { name: "Open tasks" });
    expect(await within(open).findByText("Task 1")).toBeVisible();
    expectCount(open, "6", "open tasks");
    expect(within(open).getByRole("link", { name: "Open tasks" })).toHaveAttribute(
      "href",
      "/tasks?done=false&assigneeAccountId=me",
    );
    for (const number of [1, 2, 3, 4, 5]) {
      expect(within(open).getByRole("link", { name: `OPA-${String(number)}` })).toHaveAttribute(
        "href",
        `/projects/OPA/tasks/OPA-${String(number)}`,
      );
    }
    expect(within(open).queryByRole("link", { name: "OPA-6" })).not.toBeInTheDocument();
    expect(within(open).getAllByText("Ada Lovelace")).toHaveLength(5);
    expect(open.querySelectorAll("[data-avatar]")).toHaveLength(5);
    expect(paths()).toContain(OPEN.slice(4));
  });

  it("says there are none, and does not say that while the read is still going", async () => {
    const release = hold(OPEN);
    answer();
    render(<HomePage />);

    const open = await screen.findByRole("region", { name: "Open tasks" });
    expect(within(open).getByText("Loading open tasks…")).toBeVisible();
    expect(within(open).queryByText("No open tasks are assigned to you.")).not.toBeInTheDocument();

    await release(page([]));
    expect(await within(open).findByText("No open tasks are assigned to you.")).toBeVisible();
    expectCount(open, "0", "open tasks");
  });
});

describe("overdue tasks (WS-173 test 3)", () => {
  it("does not link Overdue until the viewer's today is known", () => {
    const html = renderToStaticMarkup(<HomePage />);
    expect(html).toMatch(/<h2 id="overdue"[^>]*>Overdue<\/h2>/);
  });

  it("asks for the day before today, and says when nothing is overdue", async () => {
    answer();
    render(<HomePage />);

    const overdue = await screen.findByRole("region", { name: "Overdue" });
    expect(await within(overdue).findByText("Nothing assigned to you is overdue.")).toBeVisible();
    expectCount(overdue, "0", "overdue tasks");
    expect(within(overdue).getByRole("link", { name: "Overdue" })).toHaveAttribute(
      "href",
      `/tasks?done=false&assigneeAccountId=me&dueTo=${YESTERDAY}&sort=dueDate`,
    );
    expect(paths()).toContain(OVERDUE.slice(4));
  });
});

describe("unpicked bugs (WS-173 test 4)", () => {
  it("lists a bug an agent filed that nobody has taken, with the agent's avatar", async () => {
    const bug = item(7, todo, {
      type: "bug",
      title: "Checkout answers 500",
      reporter: QA_BOT,
    });
    answer({ [BUGS]: page([bug]) });
    render(<HomePage />);

    const bugs = await screen.findByRole("region", { name: "Unpicked bugs" });
    expect(await within(bugs).findByText("Checkout answers 500")).toBeVisible();
    expectCount(bugs, "1", "unpicked bug");
    expect(within(bugs).getByText("QA Bot")).toBeVisible();
    expect(bugs.querySelectorAll("[data-avatar]")).toHaveLength(1);
    expect(within(bugs).getByRole("link", { name: "Unpicked bugs" })).toHaveAttribute(
      "href",
      "/tasks?type=bug&done=false&assigneeAccountId=none&reporterKind=agent&sort=-created",
    );
    expect(within(bugs).getByRole("link", { name: "OPA-7" })).toHaveAttribute(
      "href",
      "/projects/OPA/tasks/OPA-7",
    );
    expect(paths()).toContain(BUGS.slice(4));
  });

  it("says when no bug is waiting", async () => {
    answer();
    render(<HomePage />);

    const bugs = await screen.findByRole("region", { name: "Unpicked bugs" });
    expect(
      await within(bugs).findByText("No bugs from agents are waiting to be picked up."),
    ).toBeVisible();
    expectCount(bugs, "0", "unpicked bugs");
  });
});

describe("recent projects (WS-173 test 5)", () => {
  it("lists the five newest, newest first, and links each to its board", async () => {
    const projects = [1, 2, 3, 4, 5, 6].map((number): Project => {
      const day = String(number).padStart(2, "0");
      const key = number === 6 ? "WEB" : `P${day}`;
      return {
        ...opa,
        id: number === 6 ? OPS_ID : `00000000-0000-4000-8000-${day.padEnd(12, "0")}`,
        key,
        name: key,
        createdAt: `2026-01-${day}T00:00:00.000Z`,
        updatedAt: `2026-01-${day}T00:00:00.000Z`,
      };
    });
    answer({ [PROJECTS]: page(projects) });
    render(<HomePage />);

    const recent = await screen.findByRole("region", { name: "Recent projects" });
    await waitFor(() => {
      expect(
        within(recent)
          .getAllByRole("link")
          .map((link) => link.getAttribute("href")),
      ).toEqual([
        "/projects",
        "/projects/WEB",
        "/projects/P05",
        "/projects/P04",
        "/projects/P03",
        "/projects/P02",
      ]);
    });
    expect(within(recent).queryByRole("link", { name: "P01" })).not.toBeInTheDocument();
  });

  it("says when there are no projects", async () => {
    answer();
    render(<HomePage />);

    const recent = await screen.findByRole("region", { name: "Recent projects" });
    expect(await within(recent).findByText("No projects yet.")).toBeVisible();
  });
});

describe("a failed read (WS-173 test 6)", () => {
  it("says the open tasks failed, and Retry reads them again", async () => {
    answer({ [OPEN]: problem(500, "internal") });
    render(<HomePage />);

    const open = await screen.findByRole("region", { name: "Open tasks" });
    expect(await within(open).findByText("Open tasks could not be loaded.")).toBeVisible();
    expect(within(open).queryByText("No open tasks are assigned to you.")).not.toBeInTheDocument();

    on(OPEN, page([openTask(1)]));
    await userEvent.setup().click(within(open).getByRole("button", { name: "Retry" }));
    expect(await within(open).findByText("Task 1")).toBeVisible();
    expectCount(open, "1", "open task");
  });
});

describe("the home in Português (WS-181 test 4)", () => {
  function renderInPortuguese() {
    return render(
      <InterfaceLanguageProvider language="pt-PT">
        <HomeDashboard />
      </InterfaceLanguageProvider>,
    );
  }

  function project(number: number): Project {
    const day = String(number).padStart(2, "0");
    return {
      ...opa,
      id: `00000000-0000-4000-8000-${day.padEnd(12, "0")}`,
      key: `P${day}`,
      name: `Projeto guardado ${day}`,
      createdAt: `2026-01-${day}T00:00:00.000Z`,
      updatedAt: `2026-01-${day}T00:00:00.000Z`,
    };
  }

  it("writes the headings, counts and dates in Português, and keeps stored text and order", async () => {
    const tasks = [
      item(1, todo, { reporter: ADA, title: "Write the guide", dueDate: "2026-12-10" }),
      item(2, todo, { reporter: ADA, title: "Fix the leak" }),
    ];
    const late = item(3, todo, { reporter: ADA, title: "Late one", dueDate: "2026-12-01" });
    answer({
      [OPEN]: page(tasks),
      [OVERDUE]: page([late]),
      [BUGS]: page([
        item(7, todo, { type: "bug", title: "Checkout answers 500", reporter: QA_BOT }),
      ]),
      [PROJECTS]: page([project(1), project(2)]),
    });
    renderInPortuguese();

    expect(screen.getByRole("heading", { level: 1, name: "Início" })).toBeVisible();
    const open = await screen.findByRole("region", { name: "Tarefas abertas" });
    expect(await within(open).findByText("Write the guide")).toBeVisible();
    expect(
      within(open)
        .getAllByRole("link")
        .map((link) => link.textContent),
    ).toEqual(["Tarefas abertas", "OPA-1", "OPA-2"]);
    expectCount(open, "2", "tarefas abertas");
    expect(within(open).getAllByText("Ada Lovelace")).toHaveLength(2);
    expect(within(open).getAllByText(opa.name)).toHaveLength(2);
    expect(
      within(open).getByText(`Prazo: ${formatCalendarDate("pt-PT", "2026-12-10")}`),
    ).toBeVisible();

    const overdue = screen.getByRole("region", { name: "Em atraso" });
    expect(await within(overdue).findByText("Late one")).toBeVisible();
    expectCount(overdue, "1", "tarefa em atraso");
    expect(
      within(overdue).getByText(`Em atraso, prazo: ${formatCalendarDate("pt-PT", "2026-12-01")}`),
    ).toBeVisible();

    const bugs = screen.getByRole("region", { name: "Bugs por atribuir" });
    expect(await within(bugs).findByText("Checkout answers 500")).toBeVisible();
    expectCount(bugs, "1", "bug por atribuir");

    const recent = screen.getByRole("region", { name: "Projetos recentes" });
    await waitFor(() => {
      expect(
        within(recent)
          .getAllByRole("link")
          .map((link) => link.textContent),
      ).toEqual(["Projetos recentes", "Projeto guardado 02", "Projeto guardado 01"]);
    });
  });

  it("says there is nothing, in Português", async () => {
    answer();
    renderInPortuguese();

    const open = await screen.findByRole("region", { name: "Tarefas abertas" });
    expect(await within(open).findByText("Não tem tarefas abertas atribuídas.")).toBeVisible();
    expectCount(open, "0", "tarefas abertas");
    const overdue = screen.getByRole("region", { name: "Em atraso" });
    expect(
      await within(overdue).findByText("Nada do que lhe está atribuído está em atraso."),
    ).toBeVisible();
    expectCount(overdue, "0", "tarefas em atraso");
    const bugs = screen.getByRole("region", { name: "Bugs por atribuir" });
    expect(
      await within(bugs).findByText("Não há bugs de agentes à espera de responsável."),
    ).toBeVisible();
    expectCount(bugs, "0", "bugs por atribuir");
    const recent = screen.getByRole("region", { name: "Projetos recentes" });
    expect(await within(recent).findByText("Ainda não há projetos.")).toBeVisible();
  });

  it("says what is loading and what failed, and retries, in Português", async () => {
    const release = hold(OPEN);
    answer({
      [OVERDUE]: problem(500, "internal"),
      [BUGS]: problem(500, "internal"),
      [PROJECTS]: problem(500, "internal"),
    });
    renderInPortuguese();

    const open = await screen.findByRole("region", { name: "Tarefas abertas" });
    expect(within(open).getByText("A carregar as tarefas abertas…")).toBeVisible();
    expect(
      await screen.findByText("Não foi possível carregar as tarefas em atraso."),
    ).toBeVisible();
    expect(
      await screen.findByText("Não foi possível carregar os bugs por atribuir."),
    ).toBeVisible();
    expect(await screen.findByText("Não foi possível carregar os projetos.")).toBeVisible();
    expect(screen.getAllByRole("button", { name: "Tentar novamente" })).toHaveLength(3);

    await release(problem(500, "internal"));
    expect(
      await within(open).findByText("Não foi possível carregar as tarefas abertas."),
    ).toBeVisible();

    on(OPEN, page([]));
    await userEvent.setup().click(within(open).getByRole("button", { name: "Tentar novamente" }));
    expect(await within(open).findByText("Não tem tarefas abertas atribuídas.")).toBeVisible();
  });

  it("shows the loading sentences of the other sections in Português", () => {
    hold(OPEN);
    hold(BUGS);
    hold(PROJECTS);
    answer();
    renderInPortuguese();

    expect(screen.getByText("A carregar as tarefas em atraso…")).toBeVisible();
    expect(screen.getByText("A carregar os bugs por atribuir…")).toBeVisible();
    expect(screen.getByText("A carregar os projetos…")).toBeVisible();
  });
});
