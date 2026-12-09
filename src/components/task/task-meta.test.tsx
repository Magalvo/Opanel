import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { InterfaceLanguageProvider } from "@/components/interface-language";
import { formatCalendarDate, translate } from "@/lib/i18n";

import { DueDateText, formatPoints, PRIORITY_KEYS, PriorityIcon } from "./task-meta";

// WS-202 test 3: story points as a number of the interface language.
describe("formatPoints", () => {
  it("writes the half as 0,5 in Portuguese and 0.5 in English, whole points plainly", () => {
    expect(formatPoints("pt-PT", 0.5)).toBe("0,5");
    expect(formatPoints("en", 0.5)).toBe("0.5");
    expect(formatPoints("pt-PT", 13)).toBe("13");
    expect(formatPoints("en", 0)).toBe("0");
  });
});

// Priority and due date as cards and the task detail show them (WS-110 section 2,
// tests 3 and 4).

describe("PriorityIcon", () => {
  it("is an image named after the priority, with the same title, one icon per level", () => {
    const icons = new Set<string>();
    for (const priority of ["low", "medium", "high", "urgent"] as const) {
      const { unmount } = render(<PriorityIcon priority={priority} />);
      const name = translate("en", "taskMeta.priorityLabel", {
        priority: translate("en", PRIORITY_KEYS[priority]),
      });
      const image = screen.getByRole("img", { name });
      expect(image).toHaveAttribute("title", name);
      icons.add(image.querySelector("svg")?.getAttribute("class") ?? "");
      unmount();
    }

    expect(icons.size).toBe(4);
  });

  it("shows nothing for none", () => {
    const { container } = render(<PriorityIcon priority="none" />);

    expect(container).toBeEmptyDOMElement();
  });

  it("names the five levels in the catalog", () => {
    expect(
      (["none", "low", "medium", "high", "urgent"] as const).map((priority) =>
        translate("en", PRIORITY_KEYS[priority]),
      ),
    ).toEqual(["None", "Low", "Medium", "High", "Urgent"]);
  });
});

describe("DueDateText", () => {
  it("says when the task is due", () => {
    render(<DueDateText dueDate="2026-12-01" overdue={false} />);

    expect(screen.getByText("Due Dec 1, 2026")).toBeInTheDocument();
  });

  it("says Overdue in words when it is", () => {
    render(<DueDateText dueDate="2026-12-01" overdue />);

    expect(screen.getByText("Overdue, due Dec 1, 2026")).toBeInTheDocument();
  });

  it("shows nothing without a date", () => {
    const { container } = render(<DueDateText dueDate={null} overdue={false} />);

    expect(container).toBeEmptyDOMElement();
  });

  it("is written in the interface language, on the same calendar day (WS-181 test 1)", () => {
    const date = formatCalendarDate("pt-PT", "2026-12-01");
    expect(date).toContain("2026");
    const { rerender } = render(
      <InterfaceLanguageProvider language="pt-PT">
        <DueDateText dueDate="2026-12-01" overdue={false} />
      </InterfaceLanguageProvider>,
    );

    expect(screen.getByText(`Prazo: ${date}`)).toBeInTheDocument();

    rerender(
      <InterfaceLanguageProvider language="pt-PT">
        <DueDateText dueDate="2026-12-01" overdue />
      </InterfaceLanguageProvider>,
    );

    expect(screen.getByText(`Em atraso, prazo: ${date}`)).toBeInTheDocument();
  });
});

// WS-182 test 3: the words follow the interface language; the day does not move.
describe("PriorityIcon and DueDateText in Português (WS-182)", () => {
  it("names the priority in Portuguese", () => {
    for (const [priority, name] of [
      ["low", "Prioridade: Baixa"],
      ["medium", "Prioridade: Média"],
      ["high", "Prioridade: Alta"],
      ["urgent", "Prioridade: Urgente"],
    ] as const) {
      const { unmount } = render(
        <InterfaceLanguageProvider language="pt-PT">
          <PriorityIcon priority={priority} />
        </InterfaceLanguageProvider>,
      );
      expect(screen.getByRole("img", { name })).toHaveAttribute("title", name);
      unmount();
    }
  });

  it("writes the due date and overdue in Portuguese, on the same calendar day", () => {
    const date = formatCalendarDate("pt-PT", "2026-12-01");
    const { unmount } = render(
      <InterfaceLanguageProvider language="pt-PT">
        <DueDateText dueDate="2026-12-01" overdue={false} />
      </InterfaceLanguageProvider>,
    );
    expect(screen.getByText(`Prazo: ${date}`)).toBeInTheDocument();
    unmount();

    render(
      <InterfaceLanguageProvider language="pt-PT">
        <DueDateText dueDate="2026-12-01" overdue />
      </InterfaceLanguageProvider>,
    );
    expect(screen.getByText(`Em atraso, prazo: ${date}`)).toBeInTheDocument();
  });
});
