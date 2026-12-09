import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { InterfaceLanguageProvider } from "@/components/interface-language";
import { formatCalendarDate } from "@/lib/i18n";

import { CardBody } from "./task-card";
import { bugLabel, ref, task, todo, uiLabel } from "./test-data";

// A card's labels (WS-108 test 2).

describe("a card's labels (WS-108)", () => {
  it("shows the labels as chips, by name, after the badges", () => {
    render(<CardBody task={task(1, todo.id, { labels: [ref(bugLabel), ref(uiLabel)] })} />);

    const list = screen.getByRole("list", { name: "Labels" });
    expect(Array.from(list.querySelectorAll("li")).map((item) => item.textContent)).toEqual([
      "Bug",
      "UI",
    ]);
  });

  it("shows no list for a task without labels", () => {
    render(<CardBody task={task(1, todo.id)} />);

    expect(screen.queryByRole("list", { name: "Labels" })).not.toBeInTheDocument();
  });
});

// A card's priority and due date (WS-110 test 5), with the viewer's date fixed.

describe("a card's priority and due date (WS-110)", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 10, 23, 12, 0));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("shows the priority as a named icon and the due date as text", () => {
    render(<CardBody task={task(1, todo.id, { priority: "high", dueDate: "2026-12-01" })} />);

    expect(screen.getByRole("img", { name: "Priority: High" })).toBeInTheDocument();
    expect(screen.getByText("Due Dec 1, 2026")).toBeInTheDocument();
  });

  it("shows nothing for priority none and no due date", () => {
    render(<CardBody task={task(1, todo.id)} />);

    expect(screen.queryByRole("img", { name: /^Priority/ })).not.toBeInTheDocument();
    expect(screen.queryByText(/Due /)).not.toBeInTheDocument();
  });

  it("says Overdue for a past date outside a done column", () => {
    render(<CardBody task={task(1, todo.id, { dueDate: "2026-11-22" })} />);

    expect(screen.getByText("Overdue, due Nov 22, 2026")).toBeInTheDocument();
  });

  it("does not say Overdue in a done column, nor for a task due today", () => {
    const { unmount } = render(
      <CardBody task={task(1, todo.id, { dueDate: "2026-11-22" })} done />,
    );
    expect(screen.getByText("Due Nov 22, 2026")).toBeInTheDocument();
    unmount();

    render(<CardBody task={task(1, todo.id, { dueDate: "2026-11-23" })} />);
    expect(screen.getByText("Due Nov 23, 2026")).toBeInTheDocument();
  });
});

// A card's sub-task marks (WS-135 test 6). The backlog's rows show the same `CardBody`.

describe("a card's sub-task marks (WS-135)", () => {
  const parentRef = {
    id: "aaaaaaaa-aaaa-4aaa-8aaa-000000000009",
    key: "OPA-9",
    title: "Release 2.0",
  };

  it("shows a sub-task's parent key, named as its parent", () => {
    render(<CardBody task={task(1, todo.id, { parent: parentRef })} />);

    const mark = screen.getByText("OPA-9");
    expect(mark.closest("[aria-label]")).toHaveAttribute("aria-label", "Sub-task of OPA-9");
  });

  it("shows a parent's progress, named in words", () => {
    render(<CardBody task={task(9, todo.id, { subtasks: { done: 2, total: 5 } })} />);

    expect(screen.getByLabelText("2 of 5 sub-tasks done")).toHaveTextContent("2/5");
  });

  it("shows neither mark on a task that is neither", () => {
    render(<CardBody task={task(1, todo.id)} />);

    expect(screen.queryByLabelText(/sub-tasks done/)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/^Sub-task of/)).not.toBeInTheDocument();
  });
});

// A card's story points (WS-139 test 11).

describe("a card's story points (WS-139)", () => {
  it("shows the number, named in words, after the due date", () => {
    render(<CardBody task={task(1, todo.id, { dueDate: "2030-12-01", storyPoints: 3 })} />);

    const badge = screen.getByLabelText("3 story points");
    expect(badge).toHaveTextContent("3");
    const due = screen.getByText(/Due Dec 1, 2030/);
    expect(due.compareDocumentPosition(badge) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("says one story point for 1, and the half for 0.5", () => {
    const { unmount } = render(<CardBody task={task(1, todo.id, { storyPoints: 1 })} />);
    expect(screen.getByLabelText("1 story point")).toHaveTextContent("1");
    unmount();

    render(<CardBody task={task(1, todo.id, { storyPoints: 0.5 })} />);
    expect(screen.getByLabelText("0.5 story points")).toHaveTextContent("0.5");
  });

  it("shows 0 points, and nothing without points", () => {
    const { unmount } = render(<CardBody task={task(1, todo.id, { storyPoints: 0 })} />);
    expect(screen.getByLabelText("0 story points")).toHaveTextContent("0");
    unmount();

    render(<CardBody task={task(1, todo.id)} />);
    expect(screen.queryByLabelText(/story point/)).not.toBeInTheDocument();
  });
});

// A card's colours (WS-155 test 5): the type icon and the High priority icon, tinted.

describe("a card's colours (WS-155)", () => {
  function typeIcon(name: string) {
    const badge = screen.getByText(name, { selector: "[data-slot=badge]" });
    const icon = badge.querySelector("svg");
    if (icon === null) throw new Error(`no icon in the ${name} badge`);
    return icon;
  }

  it.each([
    ["task", "Task", "text-info-strong"],
    ["bug", "Bug", "text-destructive-strong"],
    ["story", "Story", "text-success-strong"],
  ] as const)("tints the %s icon and keeps its name", (type, name, colour) => {
    render(<CardBody task={task(1, todo.id, { type })} />);

    expect(typeIcon(name)).toHaveClass(colour);
    expect(typeIcon(name)).toHaveAttribute("aria-hidden", "true");
  });

  it("shows High priority in the warning colour, and Urgent in the destructive one", () => {
    const { unmount } = render(<CardBody task={task(1, todo.id, { priority: "high" })} />);
    expect(screen.getByRole("img", { name: "Priority: High" })).toHaveClass("text-warning-strong");
    unmount();

    render(<CardBody task={task(1, todo.id, { priority: "urgent" })} />);
    expect(screen.getByRole("img", { name: "Priority: Urgent" })).toHaveClass("text-destructive");
  });
});

describe("a card's assignee (WS-171 test 4)", () => {
  const ada = {
    id: "66666666-6666-4666-8666-666666666666",
    name: "Ada Lovelace",
    active: true,
  };

  it("shows the assignee's initials on their colour, beside the name", () => {
    render(<CardBody task={task(1, todo.id, { assignee: ada })} />);

    expect(screen.getByText("Ada Lovelace")).toBeInTheDocument();
    expect(screen.getByText("AL")).toHaveClass("bg-avatar-1", "text-avatar-fg");
  });

  it("shows no avatar when nobody is assigned", () => {
    const { container } = render(<CardBody task={task(1, todo.id)} />);

    expect(container.querySelector("[data-avatar]")).toBeNull();
  });
});

// WS-182 test 2: a card in Portuguese. Its words follow the language; what was stored, and
// the day a due date falls on, do not.

describe("a card in Português (WS-182)", () => {
  const ada = { id: "66666666-6666-4666-8666-666666666666", name: "Ada Lovelace", active: true };
  const team = { id: "88888888-8888-4888-8888-888888888888", name: "Frontend" };

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 10, 23, 12, 0));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  function renderPt(ui: ReactNode) {
    return render(<InterfaceLanguageProvider language="pt-PT">{ui}</InterfaceLanguageProvider>);
  }

  it("writes type, priority, severity, reports, points and sub-tasks in Portuguese", () => {
    renderPt(
      <CardBody
        task={task(1, todo.id, {
          title: "Fix the login",
          type: "bug",
          severity: "critical",
          occurrences: 3,
          priority: "urgent",
          storyPoints: 1,
          assignee: ada,
          assigneeTeam: team,
          parent: { id: "aaaaaaaa-aaaa-4aaa-8aaa-000000000009", key: "OPA-9", title: "Release" },
          subtasks: { done: 2, total: 5 },
        })}
      />,
    );

    expect(screen.getByText("Erro", { selector: "[data-slot=badge]" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Prioridade: Urgente" })).toBeInTheDocument();
    expect(screen.getByText("Gravidade:", { exact: false })).toHaveClass("sr-only");
    expect(screen.getByText("Crítica", { exact: false })).toBeInTheDocument();
    expect(screen.getByText("3 relatórios", { exact: false })).toBeInTheDocument();
    expect(screen.getByLabelText("1 ponto de história")).toHaveTextContent("1");
    expect(screen.getByLabelText("Subtarefa de OPA-9")).toHaveTextContent("OPA-9");
    expect(screen.getByLabelText("2 de 5 subtarefas concluídas")).toHaveTextContent("2/5");
    // Stored text stays as stored.
    expect(screen.getByText("Fix the login")).toBeInTheDocument();
    expect(screen.getByText("OPA-1")).toBeInTheDocument();
    expect(screen.getByText("Ada Lovelace")).toBeInTheDocument();
    expect(screen.getByText("Frontend")).toBeInTheDocument();
  });

  it("writes the due date in Portuguese on the same day, overdue from the browser's today", () => {
    const { unmount } = renderPt(<CardBody task={task(1, todo.id, { dueDate: "2026-12-01" })} />);
    expect(
      screen.getByText(`Prazo: ${formatCalendarDate("pt-PT", "2026-12-01")}`),
    ).toBeInTheDocument();
    unmount();

    const late = renderPt(<CardBody task={task(1, todo.id, { dueDate: "2026-11-22" })} />);
    expect(
      screen.getByText(`Em atraso, prazo: ${formatCalendarDate("pt-PT", "2026-11-22")}`),
    ).toBeInTheDocument();
    late.unmount();

    // Due today is not overdue, in either language.
    renderPt(<CardBody task={task(1, todo.id, { dueDate: "2026-11-23" })} />);
    expect(
      screen.getByText(`Prazo: ${formatCalendarDate("pt-PT", "2026-11-23")}`),
    ).toBeInTheDocument();
  });

  it("writes half a point as 0,5, as the task page does (WS-202 test 3)", () => {
    renderPt(<CardBody task={task(1, todo.id, { storyPoints: 0.5 })} />);

    expect(screen.getByLabelText(/pontos de história$/)).toHaveTextContent(/^0,5$/);
  });
});
