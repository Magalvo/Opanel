import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { json, opa, page, PROJECT, task } from "@/components/board/test-data";
import { bodyOf, calls, hold, installFetch, on, problem } from "@/components/fake-api";
import { expectFieldHelp } from "@/components/field-help/expect-field-help";
import { InterfaceLanguageProvider } from "@/components/interface-language";
import { FakeSource } from "@/hooks/fake-event-source";
import type { InterfaceLanguage } from "@/lib/i18n";
import type { Project } from "@/lib/schemas/projects";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), refresh: vi.fn(), push: vi.fn() }),
  usePathname: () => "/projects/OPA/settings",
}));

const { ProjectFrame, useProject } = await import("./project-frame");
const { SprintsSection } = await import("./sprints-section");

// Test 1 of WS-144: the settings' "Sprints" section (section 3).

const PATCH = "PATCH /api/v1/projects/OPA";
const BOARD_FIRST = "GET /api/v1/projects/OPA/tasks?limit=1";

function Harness({ readOnly }: Readonly<{ readOnly: boolean }>) {
  const [message, setMessage] = useState("");
  const { project } = useProject();
  return (
    <>
      <p role="status">{message}</p>
      <SprintsSection announce={setMessage} readOnly={readOnly || project.archivedAt !== null} />
    </>
  );
}

async function renderSection({
  project = opa,
  readOnly = false,
  language = "en",
}: { project?: Project; readOnly?: boolean; language?: InterfaceLanguage } = {}) {
  on(PROJECT, json(project));
  const user = userEvent.setup();
  const tree = (locked: boolean) => (
    <InterfaceLanguageProvider language={language}>
      <ProjectFrame projectKey="OPA" canManageProjects>
        <Harness readOnly={locked} />
      </ProjectFrame>
    </InterfaceLanguageProvider>
  );
  const view = render(tree(readOnly));
  await screen.findByRole("region", { name: "Sprints" });
  return Object.assign(user, {
    losePermission: () => {
      view.rerender(tree(true));
    },
  });
}

async function changeProject(project: Project) {
  on(PROJECT, json(project));
  await act(() => {
    FakeSource.latest().send("project.changed", {
      id: crypto.randomUUID(),
      type: "project.changed",
      projectId: opa.id,
      entity: "project",
      entityId: opa.id,
      version: project.version,
      actorAccountId: "55555555-5555-4555-8555-555555555555",
      at: "2026-12-05T10:00:00.000Z",
    });
    return Promise.resolve();
  });
}

function toggle() {
  return within(screen.getByRole("region", { name: "Sprints" })).getByRole("switch", {
    name: "Use sprints",
  });
}

beforeEach(() => {
  installFetch();
  FakeSource.all = [];
  FakeSource.autoOpen = true;
  vi.stubGlobal("EventSource", FakeSource);
  on(BOARD_FIRST, page([task(1, "11111111-1111-4111-8111-111111111111")], "next"));
});

describe("Sprint setting confirmations (WS-149)", () => {
  it.each([true, false])("closes when someone already set sprints to %s", async (to) => {
    const user = await renderSection({ project: { ...opa, sprintsEnabled: !to } });
    await user.click(toggle());
    const dialog = screen.getByRole("alertdialog", {
      name: to ? "Use sprints?" : "Stop using sprints?",
    });
    const submit = within(dialog).getByRole("button", {
      name: to ? "Use sprints" : "Stop using sprints",
    });
    await waitFor(() => expect(submit).toBeEnabled());
    await changeProject({ ...opa, sprintsEnabled: to, version: 4 });
    fireEvent.click(submit);
    expect(calls("PATCH")).toHaveLength(0);
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(
      to ? "Sprints were already turned on." : "Sprints were already turned off.",
    );
    await waitFor(() => expect(toggle()).toHaveFocus());
  });

  it("uses the latest project version and the original choice after a rename", async () => {
    const user = await renderSection();
    await user.click(toggle());
    await changeProject({ ...opa, name: "Renamed", version: 4 });
    const dialog = screen.getByRole("alertdialog", { name: "Use sprints?" });
    on(PATCH, json({ ...opa, name: "Renamed", sprintsEnabled: true, version: 5 }));
    await user.click(within(dialog).getByRole("button", { name: "Use sprints" }));
    expect(bodyOf(calls("PATCH")[0]?.[1])).toEqual({ sprintsEnabled: true, version: 4 });
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Sprints are on."));
  });

  it("waits for its own answer when the matching live update arrives first", async () => {
    const user = await renderSection();
    const answer = hold(PATCH);
    const updated = { ...opa, sprintsEnabled: true, version: 4 };
    await user.click(toggle());
    const dialog = screen.getByRole("alertdialog", { name: "Use sprints?" });
    const submit = within(dialog).getByRole("button", { name: "Use sprints" });
    await waitFor(() => expect(submit).toBeEnabled());
    await user.click(submit);
    await changeProject(updated);
    expect(dialog).toBeVisible();
    expect(submit).toBeDisabled();
    await act(() => answer(json(updated)));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Sprints are on."));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(calls("PATCH")).toHaveLength(1);
  });

  it.each(["archive", "permission"])(
    "closes and announces when access changes: %s",
    async (reason) => {
      const user = await renderSection();
      await user.click(toggle());
      const dialog = screen.getByRole("alertdialog", { name: "Use sprints?" });
      const submit = within(dialog).getByRole("button", { name: "Use sprints" });
      await waitFor(() => expect(submit).toBeEnabled());
      if (reason === "archive") {
        await changeProject({ ...opa, version: 4, archivedAt: "2026-12-05T12:00:00.000Z" });
      } else {
        user.losePermission();
      }
      await waitFor(() => expect(dialog).not.toBeInTheDocument());
      fireEvent.click(submit);
      expect(calls("PATCH")).toHaveLength(0);
      expect(screen.getByRole("status")).toHaveTextContent(
        reason === "archive" ? "The project is archived." : "You can no longer manage sprints.",
      );
      await waitFor(() => expect(screen.getByRole("heading", { name: "Sprints" })).toHaveFocus());
    },
  );
});

describe("SprintsSection (WS-144 section 3, test 1)", () => {
  it("shows a named switch, off in a project without sprints, and says what sprints do", async () => {
    await renderSection();

    expect(toggle()).not.toBeChecked();
    expect(screen.getByRole("region", { name: "Sprints" })).toHaveTextContent(
      /the board shows the active sprint/,
    );
  });

  it("says the board's tasks become Sprint 1 before turning sprints on, and sends the change", async () => {
    on(PATCH, json({ ...opa, sprintsEnabled: true, version: 4 }));
    const user = await renderSection();

    await user.click(toggle());
    const dialog = await screen.findByRole("alertdialog", { name: "Use sprints?" });
    await waitFor(() => {
      expect(dialog).toHaveTextContent(
        "Tasks on the board become 'Sprint 1', with their parents and sub-tasks, active from today for 14 days. You can rename it and change its dates in the backlog.",
      );
    });
    await user.click(within(dialog).getByRole("button", { name: "Use sprints" }));

    expect(bodyOf(calls("PATCH")[0]?.[1])).toEqual({ sprintsEnabled: true, version: 3 });
    await waitFor(() => {
      expect(toggle()).toBeChecked();
    });
    expect(screen.getByRole("status")).toHaveTextContent("Sprints are on.");
    expect(toggle()).toHaveFocus();
  });

  it("says no sprint is created when the board is empty", async () => {
    on(BOARD_FIRST, page([]));
    const user = await renderSection();

    await user.click(toggle());

    const dialog = await screen.findByRole("alertdialog", { name: "Use sprints?" });
    await waitFor(() => {
      expect(dialog).toHaveTextContent("No sprint is created.");
    });
    expect(dialog).not.toHaveTextContent("Sprint 1");
  });

  it("says what happens to completed sprints before turning sprints off", async () => {
    on(PATCH, json({ ...opa, sprintsEnabled: false, version: 5 }));
    const user = await renderSection({ project: { ...opa, sprintsEnabled: true, version: 4 } });

    expect(toggle()).toBeChecked();
    await user.click(toggle());
    const dialog = await screen.findByRole("alertdialog", { name: "Stop using sprints?" });
    expect(dialog).toHaveTextContent(
      "Done tasks of completed sprints come back to the board, and planned sprints are kept for later.",
    );
    await user.click(within(dialog).getByRole("button", { name: "Stop using sprints" }));

    expect(bodyOf(calls("PATCH")[0]?.[1])).toEqual({ sprintsEnabled: false, version: 4 });
    await waitFor(() => {
      expect(toggle()).not.toBeChecked();
    });
    expect(screen.getByRole("status")).toHaveTextContent("Sprints are off.");
  });

  it("explains sprint_active with a link to the board, and stays on", async () => {
    on(PATCH, problem(409, "sprint_active"));
    const user = await renderSection({ project: { ...opa, sprintsEnabled: true, version: 4 } });

    await user.click(toggle());
    const dialog = await screen.findByRole("alertdialog", { name: "Stop using sprints?" });
    await user.click(within(dialog).getByRole("button", { name: "Stop using sprints" }));

    const region = screen.getByRole("region", { name: "Sprints" });
    await waitFor(() => {
      expect(region).toHaveTextContent("Complete the active sprint first.");
    });
    expect(within(region).getByRole("link", { name: "Open the board" })).toHaveAttribute(
      "href",
      "/projects/OPA",
    );
    expect(toggle()).toBeChecked();
  });

  it("shows the current project on a version conflict and says why", async () => {
    const current = { ...opa, sprintsEnabled: true, version: 6 };
    on(PATCH, () =>
      Response.json(
        {
          type: "about:blank",
          title: "Conflict",
          status: 409,
          code: "version_conflict",
          detail: "A problem.",
          requestId: "0f8b6c1e-3a52-4d7b-9a51-0c1f1c2d3e4f",
          current,
        },
        { status: 409, headers: { "Content-Type": "application/problem+json" } },
      ),
    );
    const user = await renderSection();

    await user.click(toggle());
    const dialog = await screen.findByRole("alertdialog", { name: "Use sprints?" });
    await user.click(within(dialog).getByRole("button", { name: "Use sprints" }));

    await waitFor(() => {
      expect(screen.getByRole("status")).toHaveTextContent(
        "Someone else changed this project. Their version is shown; make your change again.",
      );
    });
    expect(toggle()).toBeChecked();
  });

  it("changes nothing when the dialog is cancelled", async () => {
    const user = await renderSection();

    await user.click(toggle());
    const dialog = await screen.findByRole("alertdialog", { name: "Use sprints?" });
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));

    expect(calls("PATCH")).toHaveLength(0);
    expect(toggle()).not.toBeChecked();
    await waitFor(() => {
      expect(toggle()).toHaveFocus();
    });
  });

  it("is read-only without sprints:manage, still showing the setting", async () => {
    await renderSection({ project: { ...opa, sprintsEnabled: true }, readOnly: true });

    expect(toggle()).toBeChecked();
    expect(toggle()).toBeDisabled();
  });

  it("follows someone else's change of the setting", async () => {
    await renderSection();
    await changeProject({ ...opa, sprintsEnabled: true, version: 4 });

    await waitFor(() => {
      expect(toggle()).toBeChecked();
    });
  });
});

// WS-151 test 4: help next to "Use sprints".
describe("SprintsSection: field help (WS-151)", () => {
  it("has help next to Use sprints, and asks the same with its box open", async () => {
    const user = await renderSection();
    const region = screen.getByRole("region", { name: "Sprints" });

    expectFieldHelp(region, [["Use sprints", "use sprints"]]);
    await user.click(within(region).getByRole("button", { name: "About use sprints" }));
    await user.click(toggle());

    expect(screen.getByRole("alertdialog", { name: "Use sprints?" })).toBeInTheDocument();
    expect(calls("PATCH")).toHaveLength(0);
  });
});

// WS-186 test 7: the "Sprints" setting in the reader's interface language.
describe("SprintsSection in Portuguese", () => {
  it("names the switch, asks and answers in Portuguese", async () => {
    on(PATCH, json({ ...opa, sprintsEnabled: true, version: 4 }));
    const user = await renderSection({ language: "pt-PT" });
    const region = screen.getByRole("region", { name: "Sprints" });
    expect(
      within(region).getByText(
        "Trabalhe em sprints com duração fixa: o quadro mostra o sprint ativo e o backlog " +
          "agrupa as tarefas por sprint.",
      ),
    ).toBeVisible();

    await user.click(within(region).getByRole("switch", { name: "Usar sprints" }));
    const dialog = screen.getByRole("alertdialog", { name: "Usar sprints?" });
    expect(
      await within(dialog).findByText(
        "As tarefas do quadro passam para o 'Sprint 1', com as tarefas-mãe e as subtarefas, " +
          "ativo a partir de hoje durante 14 dias. Pode mudar-lhe o nome e as datas no backlog.",
      ),
    ).toBeVisible();
    expect(within(dialog).getByRole("button", { name: "Cancelar" })).toBeVisible();
    await user.click(within(dialog).getByRole("button", { name: "Usar sprints" }));

    await waitFor(() => {
      expect(screen.getByRole("status")).toHaveTextContent("Os sprints estão ativados.");
    });
  });
});

// WS-188 test 7: the sprint sentence the setting borrows, in the reader's language.
describe("SprintsSection in Portuguese: an active sprint (WS-188)", () => {
  it("explains sprint_active in Portuguese, with the way to the board", async () => {
    on(PATCH, problem(409, "sprint_active"));
    const user = await renderSection({
      project: { ...opa, sprintsEnabled: true, version: 4 },
      language: "pt-PT",
    });
    const region = screen.getByRole("region", { name: "Sprints" });

    await user.click(within(region).getByRole("switch", { name: "Usar sprints" }));
    const dialog = await screen.findByRole("alertdialog", { name: "Deixar de usar sprints?" });
    await user.click(within(dialog).getByRole("button", { name: "Deixar de usar sprints" }));

    await waitFor(() => {
      expect(region).toHaveTextContent("Conclua primeiro o sprint ativo.");
    });
  });
});
