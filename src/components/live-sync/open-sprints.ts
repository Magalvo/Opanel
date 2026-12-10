// The open sprints, a part of the board's and the backlog's Live sync (WS-148, WS-205): the
// active and planned sprints of a project with sprints, merged by version and by a clock of
// the page's own changes. The core reads them and holds their answers (`part.ts`); a read
// that finds another active sprint, or none, loads the view again.
import { activeSprintOf, plannedSprintsOf } from "@/components/sprints/sections";
import type { ProjectEvent } from "@/lib/schemas/events";
import type { Sprint } from "@/lib/schemas/sprints";

import type { LivePhase } from "./live-sync";
import type { PartControl, PartReader } from "./part";

/** The open sprints in a view's snapshot. */
export interface OpenSprintsView {
  readonly phase: LivePhase;
  readonly items: readonly Sprint[];
  /** A read after the first one failed: what is shown may be old (WS-148 section 5). */
  readonly stale: boolean;
}

export const NO_OPEN_SPRINTS: OpenSprintsView = { phase: "loading", items: [], stale: false };

/** What a page does to the open sprints. */
export interface OpenSprintsCommands {
  /** Shows a sprint this page created or changed, as the API returned it. */
  put: (sprint: Sprint) => void;
  /** Takes out a sprint this page deleted. */
  remove: (sprintId: string) => void;
  /** Reads them now, or once more after the read that runs. */
  reload: () => Promise<void>;
  /** Asks for a read, at most one a second. */
  refresh: () => void;
  /** Whether the project has sprints: turned on or off, as if the page had just opened. */
  setEnabled: (on: boolean) => void;
}

/** What the pages read: the view's sprints, its active and planned ones, and the commands. */
export interface ShownSprints extends OpenSprintsView, OpenSprintsCommands {
  readonly active: Sprint | null;
  readonly planned: Sprint[];
}

export function shownSprints(view: OpenSprintsView, commands: OpenSprintsCommands): ShownSprints {
  return {
    ...view,
    ...commands,
    active: activeSprintOf(view.items),
    planned: plannedSprintsOf(view.items),
  };
}

/** What this page changed, and what the reads found, dropped when turned on or off. */
interface Known {
  /** When this page last put or took out each sprint, on the part's clock. */
  put: Map<string, number>;
  removed: Map<string, number>;
  /** A read has succeeded. */
  loaded: boolean;
  /** The active sprint's id after the last read; `undefined` before the first one. */
  activeId: string | null | undefined;
}

function nothingKnown(): Known {
  return { put: new Map(), removed: new Map(), loaded: false, activeId: undefined };
}

/** Whether a task or a column changed, and with it the totals of a sprint (deviation 2). */
function changesTotals(event: ProjectEvent): boolean {
  return event.type.startsWith("task.") || event.type === "column.changed";
}

/**
 * The open sprints' part. `current` and `show` are the view's snapshot of them; `reloadView`
 * loads the view, which a start or a completion changes (WS-144 section 9).
 */
export function createOpenSprints({
  read,
  current,
  show,
  reloadView,
}: {
  read: () => Promise<Sprint[]>;
  current: () => OpenSprintsView;
  show: (view: OpenSprintsView) => void;
  reloadView: () => void;
}): {
  reader: PartReader;
  commands: (part: PartControl) => Omit<OpenSprintsCommands, "setEnabled">;
} {
  let known = nothingKnown();

  function items(): readonly Sprint[] {
    return current().items;
  }

  function showItems(next: readonly Sprint[]) {
    show({ ...current(), items: next });
  }

  /**
   * The sprints after a read asked at `asked`: never an older version than the one shown,
   * none that this page took out since, and those it put since even if the read does not
   * list them.
   */
  function merged(loaded: readonly Sprint[], asked: number): Sprint[] {
    const since = (changes: Map<string, number>, id: string) => (changes.get(id) ?? 0) > asked;
    const shown = items();
    const kept = loaded
      .filter((item) => !since(known.removed, item.id))
      .map((item) => {
        const held = shown.find((other) => other.id === item.id);
        return held !== undefined && held.version > item.version ? held : item;
      });
    const missing = shown.filter(
      (item) => since(known.put, item.id) && !loaded.some((other) => other.id === item.id),
    );
    return [...kept, ...missing];
  }

  function answered(loaded: readonly Sprint[], asked: number) {
    const next = merged(loaded, asked);
    known.loaded = true;
    show({ phase: "ready", items: next, stale: false });
    const active = activeSprintOf(next)?.id ?? null;
    const before = known.activeId;
    known.activeId = active;
    if (before !== undefined && before !== active) reloadView();
  }

  const reader: PartReader = {
    read: async (asked) => {
      const loaded = await read();
      return () => {
        answered(loaded, asked);
      };
    },
    failed: () => {
      show(known.loaded ? { ...current(), stale: true } : { ...current(), phase: "error" });
    },
    urgent: (event) => event.type === "sprint.changed",
    frequent: changesTotals,
    reset: () => {
      known = nothingKnown();
      show(NO_OPEN_SPRINTS);
    },
  };

  function commands(part: PartControl) {
    return {
      /**
       * Shows a sprint this page created or changed, unless it holds as new a version. One it
       * does not hold may have been deleted or completed meanwhile, so it asks for a read.
       */
      put: (sprint: Sprint) => {
        part.overtake();
        const held = items().find((item) => item.id === sprint.id);
        if (known.removed.has(sprint.id)) return;
        if (held !== undefined && held.version >= sprint.version) return;
        if (sprint.state === "completed") {
          known.removed.set(sprint.id, part.tick());
          showItems(items().filter((item) => item.id !== sprint.id));
          return;
        }
        known.put.set(sprint.id, part.tick());
        showItems(
          held === undefined
            ? [...items(), sprint]
            : items().map((item) => (item.id === sprint.id ? sprint : item)),
        );
        if (held === undefined && !part.reading()) part.refresh();
      },
      remove: (sprintId: string) => {
        part.overtake();
        known.removed.set(sprintId, part.tick());
        showItems(items().filter((item) => item.id !== sprintId));
      },
      reload: part.reload,
      refresh: part.refresh,
    };
  }

  return { reader, commands };
}
