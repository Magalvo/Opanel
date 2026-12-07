import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { InterfaceLanguageProvider } from "@/components/interface-language";

import { EpicProgress } from "./epic-progress";

// An epic's points beside its tasks (WS-139 test 14).

const tasksOnly = { doneTasks: 2, totalTasks: 5 };

describe("EpicProgress: story points (WS-139)", () => {
  it("shows done of total points, named in words, and how many are not estimated", () => {
    render(
      <EpicProgress progress={{ ...tasksOnly, donePoints: 5, totalPoints: 13, unestimated: 2 }} />,
    );

    expect(screen.getByRole("progressbar", { name: "2 of 5 tasks done" })).toBeInTheDocument();
    expect(screen.getByLabelText("5 of 13 story points done")).toHaveTextContent("5 / 13 points");
    expect(screen.getByText("2 not estimated")).toBeInTheDocument();
  });

  it("shows halves, and no count when every task is estimated", () => {
    render(
      <EpicProgress
        progress={{ ...tasksOnly, donePoints: 2.5, totalPoints: 10.5, unestimated: 0 }}
      />,
    );

    expect(screen.getByLabelText("2.5 of 10.5 story points done")).toHaveTextContent(
      "2.5 / 10.5 points",
    );
    expect(screen.queryByText(/not estimated/)).not.toBeInTheDocument();
  });

  it("shows no points text for an epic whose tasks have no points", () => {
    const { container } = render(
      <EpicProgress progress={{ ...tasksOnly, donePoints: 0, totalPoints: 0, unestimated: 5 }} />,
    );

    expect(container).not.toHaveTextContent(/points|estimated/);
    expect(screen.getByText("2 / 5")).toBeInTheDocument();
  });

  it("still says No tasks for an epic without tasks", () => {
    const { container } = render(
      <EpicProgress
        progress={{ doneTasks: 0, totalTasks: 0, donePoints: 0, totalPoints: 0, unestimated: 0 }}
      />,
    );

    expect(container).toHaveTextContent("No tasks");
    expect(container).not.toHaveTextContent(/points/);
  });
});

describe("EpicProgress: the interface language (WS-187)", () => {
  function renderInPortuguese(progress: Parameters<typeof EpicProgress>[0]["progress"]) {
    render(
      <InterfaceLanguageProvider language="pt-PT">
        <EpicProgress progress={progress} />
      </InterfaceLanguageProvider>,
    );
  }

  it("says there are no tasks in Português", () => {
    renderInPortuguese({
      doneTasks: 0,
      totalTasks: 0,
      donePoints: 0,
      totalPoints: 0,
      unestimated: 0,
    });

    expect(screen.getByText("Sem tarefas")).toBeInTheDocument();
  });

  it("counts tasks, points and estimates in Português, and keeps the numbers", () => {
    renderInPortuguese({
      doneTasks: 2,
      totalTasks: 5,
      donePoints: 5,
      totalPoints: 13,
      unestimated: 2,
    });

    expect(
      screen.getByRole("progressbar", { name: "2 de 5 tarefas concluídas" }),
    ).toBeInTheDocument();
    expect(screen.getByText("2 / 5")).toBeInTheDocument();
    expect(screen.getByLabelText("5 de 13 pontos de história concluídos")).toHaveTextContent(
      "5 / 13 pontos",
    );
    expect(screen.getByText("2 não estimadas")).toBeInTheDocument();
  });

  it("uses the singular, and writes a half with the language's decimal mark", () => {
    const { unmount } = render(
      <InterfaceLanguageProvider language="pt-PT">
        <EpicProgress
          progress={{ doneTasks: 1, totalTasks: 1, donePoints: 0, totalPoints: 0, unestimated: 1 }}
        />
      </InterfaceLanguageProvider>,
    );
    expect(
      screen.getByRole("progressbar", { name: "1 de 1 tarefa concluída" }),
    ).toBeInTheDocument();
    unmount();

    renderInPortuguese({
      doneTasks: 2,
      totalTasks: 5,
      donePoints: 2.5,
      totalPoints: 10.5,
      unestimated: 1,
    });
    expect(screen.getByLabelText("2,5 de 10,5 pontos de história concluídos")).toHaveTextContent(
      "2,5 / 10,5 pontos",
    );
    expect(screen.getByText("1 não estimada")).toBeInTheDocument();
  });
});
