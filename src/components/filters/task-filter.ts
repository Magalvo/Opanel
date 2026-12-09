// The filter of a task page, as its URL holds it (WS-120 section 2): the API's parameter
// names and raw values, each checked with the API's own schema, so a link that works for
// the API works for the page and the other way round.
import type { z } from "zod";

import { TYPE_KEYS } from "@/components/board/task-card";
import { CATEGORY_KEYS } from "@/components/projects/categories";
import { SEVERITY_KEYS } from "@/components/task/bug-labels";
import { PRIORITY_KEYS } from "@/components/task/task-meta";
import {
  DEFAULT_INTERFACE_LANGUAGE,
  formatCalendarDate,
  type InterfaceLanguage,
  type MessageKey,
  type T,
  translatorFor,
} from "@/lib/i18n";
import type { TaskSort } from "@/lib/schemas/tasks";
import { allTasksQuerySchema, taskListQuerySchema, taskSortSchema } from "@/lib/schemas/tasks";

/** Every filter parameter, in the order a link writes them. */
export const FILTER_KEYS = [
  "projectId",
  "q",
  "type",
  "category",
  "done",
  "columnId",
  "assigneeTeamId",
  "assigneeAccountId",
  "reporterAccountId",
  "reporterKind",
  "labelId",
  "epicId",
  "sprintId",
  "priority",
  "severity",
  "dueFrom",
  "dueTo",
] as const;

export type FilterKey = (typeof FILTER_KEYS)[number];

/**
 * The board takes every filter of one project; the backlog has no column; the list across
 * projects (WS-130) has projects and no column.
 */
export const BOARD_KEYS: readonly FilterKey[] = FILTER_KEYS.filter((key) => key !== "projectId");
export const BACKLOG_KEYS: readonly FilterKey[] = BOARD_KEYS.filter((key) => key !== "columnId");
export const LIST_KEYS: readonly FilterKey[] = FILTER_KEYS.filter((key) => key !== "columnId");
/** One project's list (WS-201): the list's filters, the project being the page's own. */
export const PROJECT_LIST_KEYS: readonly FilterKey[] = LIST_KEYS.filter(
  (key) => key !== "projectId",
);

/** Raw values by parameter; an absent or empty list is no filter. */
export type TaskFilter = Partial<Record<FilterKey, readonly string[]>>;

// Each parameter's own schema: the project lists', and the list across projects' `projectId`.
const SHAPE = {
  ...taskListQuerySchema.shape,
  projectId: allTasksQuerySchema.shape.projectId,
} as unknown as Record<FilterKey, z.ZodType>;

/**
 * The filter in `params`, one parameter at a time: one the API would refuse is dropped and
 * named in `ignored`, and the others still apply (WS-120 section 2).
 */
export function readFilter(
  params: URLSearchParams,
  keys: readonly FilterKey[],
): { filter: TaskFilter; ignored: FilterKey[] } {
  const filter: Record<string, readonly string[]> = {};
  const ignored: FilterKey[] = [];
  for (const key of FILTER_KEYS) {
    const values = params.getAll(key);
    if (values.length === 0) continue;
    const parsed = SHAPE[key].safeParse(values.length === 1 ? values[0] : values);
    if (!keys.includes(key) || !parsed.success) {
      ignored.push(key);
      continue;
    }
    filter[key] = key === "q" ? [String(parsed.data)] : values;
  }
  const from = filter.dueFrom?.[0];
  const to = filter.dueTo?.[0];
  if (from !== undefined && to !== undefined && from > to) {
    delete filter.dueTo;
    ignored.push("dueTo");
  }
  return { filter, ignored };
}

/** The query string of a filter, without `?`, in a fixed order. */
export function writeFilter(filter: TaskFilter): string {
  const params = new URLSearchParams();
  for (const key of FILTER_KEYS) {
    for (const value of filter[key] ?? []) params.append(key, value);
  }
  return params.toString();
}

/** A filter as the API's task lists take it in their query (WS-160). */
export type FilterQuery = Omit<z.input<typeof taskListQuerySchema>, "limit" | "cursor"> &
  Pick<z.input<typeof allTasksQuerySchema>, "projectId">;

/**
 * The filter as an API call's query, in `FILTER_KEYS` order: one value as itself, several as
 * a list, the forms `readFilter` checked with the API's own schema (WS-120 section 2).
 */
export function filterParams(filter: TaskFilter): FilterQuery {
  const params: Partial<Record<FilterKey, string | string[]>> = {};
  for (const key of FILTER_KEYS) {
    const [only, ...more] = filter[key] ?? [];
    if (only !== undefined) params[key] = more.length === 0 ? only : [only, ...more];
  }
  // Each value is one the parameter's own schema accepted when the filter was read.
  return params as FilterQuery;
}

/** The list's default order (WT-08 decision 4), which a link leaves out. */
export const DEFAULT_SORT: TaskSort = "-updated";

/** The order in `params`; an absent one, or one the API would refuse, is the default. */
export function readSort(params: URLSearchParams): { sort: TaskSort; ignored: boolean } {
  const value = params.get("sort");
  if (value === null) return { sort: DEFAULT_SORT, ignored: false };
  const parsed = taskSortSchema.safeParse(value);
  return parsed.success
    ? { sort: parsed.data, ignored: false }
    : { sort: DEFAULT_SORT, ignored: true };
}

/** The order's query string, without `?`: nothing for the default. */
export function writeSort(sort: TaskSort): string {
  return sort === DEFAULT_SORT ? "" : `sort=${sort}`;
}

export function isEmpty(filter: TaskFilter): boolean {
  return FILTER_KEYS.every((key) => (filter[key] ?? []).length === 0);
}

function withList(filter: TaskFilter, key: FilterKey, values: readonly string[]): TaskFilter {
  const others = Object.entries(filter).filter(([name]) => name !== key);
  return Object.fromEntries(values.length === 0 ? others : [...others, [key, values]]);
}

export function withValue(filter: TaskFilter, key: FilterKey, value: string): TaskFilter {
  const values = filter[key] ?? [];
  return values.includes(value) ? filter : withList(filter, key, [...values, value]);
}

export function withoutValue(filter: TaskFilter, key: FilterKey, value: string): TaskFilter {
  return withList(
    filter,
    key,
    (filter[key] ?? []).filter((item) => item !== value),
  );
}

/** A parameter holding exactly these values, or none. */
export function withValues(
  filter: TaskFilter,
  key: FilterKey,
  values: readonly string[],
): TaskFilter {
  return withList(filter, key, values);
}

/** Names for the ids a filter holds, as far as the page knows them. */
export interface FilterNames {
  /** A project's key by its id. */
  projects?: ReadonlyMap<string, string>;
  labels?: ReadonlyMap<string, string>;
  epics?: ReadonlyMap<string, string>;
  sprints?: ReadonlyMap<string, string>;
  teams?: ReadonlyMap<string, string>;
  people?: ReadonlyMap<string, string>;
  columns?: ReadonlyMap<string, string>;
}

export interface FilterChip {
  key: FilterKey;
  value: string;
  label: string;
  /** The filter without this value. */
  without: TaskFilter;
}

function named(
  names: ReadonlyMap<string, string> | undefined,
  id: string,
  unknown: string,
): string {
  return names?.get(id) ?? unknown;
}

/** A value the API accepted for `key`, read through its catalog keys, or as itself. */
function catalogWord(t: T, keys: Readonly<Record<string, MessageKey>>, value: string): string {
  const key = keys[value];
  return key === undefined ? value : t(key);
}

function chipLabel(
  key: FilterKey,
  value: string,
  names: FilterNames,
  language: InterfaceLanguage,
  t: T,
): string {
  const chip = (sentence: MessageKey, shown: string) => t(sentence, { value: shown });
  const person = (id: string) => named(names.people, id, t("filters.unknown.person"));
  switch (key) {
    case "projectId":
      return chip("filters.chip.project", names.projects?.get(value) ?? value);
    case "q":
      return chip("filters.chip.search", value);
    case "type":
      return chip("filters.chip.type", catalogWord(t, TYPE_KEYS, value));
    case "category":
      return chip("filters.chip.category", catalogWord(t, CATEGORY_KEYS, value));
    case "done":
      return t(value === "true" ? "filters.chip.done" : "filters.chip.notDone");
    case "columnId":
      return chip(
        "filters.chip.column",
        value === "backlog"
          ? t("filters.backlog")
          : named(names.columns, value, t("filters.unknown.column")),
      );
    case "assigneeTeamId":
      return chip(
        "filters.chip.team",
        value === "none"
          ? t("filters.noTeam")
          : named(names.teams, value, t("filters.unknown.team")),
      );
    case "assigneeAccountId":
      return chip(
        "filters.chip.assignee",
        value === "me"
          ? t("filters.me")
          : value === "none"
            ? t("filters.unassigned")
            : person(value),
      );
    case "reporterAccountId":
      return chip("filters.chip.reporter", value === "me" ? t("filters.me") : person(value));
    case "reporterKind":
      return chip(
        "filters.chip.reporter",
        t(value === "agent" ? "filters.agents" : "filters.people"),
      );
    case "labelId":
      return chip("filters.chip.label", named(names.labels, value, t("filters.unknown.label")));
    case "epicId":
      return chip(
        "filters.chip.epic",
        value === "none"
          ? t("filters.noEpic")
          : named(names.epics, value, t("filters.unknown.epic")),
      );
    case "sprintId":
      return chip(
        "filters.chip.sprint",
        value === "active"
          ? t("filters.activeSprint")
          : value === "none"
            ? t("filters.noSprint")
            : named(names.sprints, value, t("filters.unknown.sprint")),
      );
    case "priority":
      return chip("filters.chip.priority", catalogWord(t, PRIORITY_KEYS, value));
    case "severity":
      return chip("filters.chip.severity", catalogWord(t, SEVERITY_KEYS, value));
    case "dueFrom":
      return t("filters.chip.dueFrom", { date: formatCalendarDate(language, value) });
    case "dueTo":
      return t("filters.chip.dueTo", { date: formatCalendarDate(language, value) });
  }
}

/**
 * One chip per value, in the order of the link (WS-120 section 3), in the reader's
 * interface language (WS-183): English unless named.
 */
export function chipsOf(
  filter: TaskFilter,
  names: FilterNames,
  language: InterfaceLanguage = DEFAULT_INTERFACE_LANGUAGE,
): FilterChip[] {
  const t = translatorFor(language);
  return FILTER_KEYS.flatMap((key) =>
    (filter[key] ?? []).map((value) => ({
      key,
      value,
      label: chipLabel(key, value, names, language, t),
      without: withoutValue(filter, key, value),
    })),
  );
}

/**
 * Where a moved item goes in the full list, from its index in the shown list once moved
 * (WS-120 section 4): right after the shown item above it, or right before the shown item
 * below it, or at the end. The index is the item's own once moved, as a drop takes it.
 */
export function fullIndex(
  full: readonly { id: string }[],
  shown: readonly { id: string }[],
  id: string,
  shownIndex: number,
): number {
  const rest = shown.filter((item) => item.id !== id);
  const above = rest[shownIndex - 1];
  const below = rest[shownIndex];
  const others = full.filter((item) => item.id !== id);
  if (above !== undefined) {
    const at = others.findIndex((item) => item.id === above.id);
    if (at !== -1) return at + 1;
  }
  if (below !== undefined) {
    const at = others.findIndex((item) => item.id === below.id);
    if (at !== -1) return at;
  }
  return others.length;
}
