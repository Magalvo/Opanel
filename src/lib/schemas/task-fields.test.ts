import { getTableColumns } from "drizzle-orm";
import { describe, expect, expectTypeOf, it } from "vitest";

import { tasks } from "@/server/db/schema";

import {
  fieldReference,
  RECORDED_TASK_FIELDS,
  sameFieldValue,
  TASK_FIELD_NAMES,
  TASK_FIELDS,
  TASK_HISTORY_FIELDS,
  type TaskFieldEntry,
} from "./task-fields";

// The task field catalogue (WT-20 decision 2, WS-167 tests 1 to 5).

describe("the task field catalogue (WS-167)", () => {
  it("has today's twelve editable fields, in recording order, each with its column", () => {
    expect(TASK_FIELD_NAMES.map((name) => [name, TASK_FIELDS[name].column])).toEqual([
      ["title", "title"],
      ["description", "description"],
      ["type", "type"],
      ["severity", "severity"],
      ["priority", "priority"],
      ["dueDate", "due_date"],
      ["storyPoints", "story_points"],
      ["assigneeTeamId", "assignee_team_id"],
      ["assigneeAccountId", "assignee_account_id"],
      ["epicId", "epic_id"],
      ["parentId", "parent_task_id"],
      ["sprintId", "sprint_id"],
    ]);
    expect(RECORDED_TASK_FIELDS).toEqual(TASK_FIELD_NAMES);
    expect(TASK_HISTORY_FIELDS).toEqual([...TASK_FIELD_NAMES, "labels"]);
  });

  it("names columns of the tasks table", () => {
    const columns = new Set(Object.values(getTableColumns(tasks)).map((column) => column.name));
    for (const name of TASK_FIELD_NAMES) {
      expect(columns, name).toContain(TASK_FIELDS[name].column);
    }
  });

  it("requires a label of every field entry (WI-190: timeline words come from the catalog)", () => {
    expect(TASK_FIELD_NAMES.map((name) => TASK_FIELDS[name].label)).toEqual([
      "title",
      "description",
      "type",
      "severity",
      "priority",
      "due date",
      "story points",
      "team",
      "assignee",
      "epic",
      "parent",
      "sprint",
    ]);
    expectTypeOf<{
      column: "title";
      recorded: true;
      comparison: "exact";
    }>().not.toExtend<TaskFieldEntry>();
    expectTypeOf<{
      column: "title";
      recorded: true;
      comparison: "exact";
      label: "title";
    }>().toExtend<TaskFieldEntry>();
  });

  it("compares values exactly, as numbers or as days", () => {
    expect(sameFieldValue("exact", "a", "a")).toBe(true);
    expect(sameFieldValue("exact", "a", "b")).toBe(false);
    expect(sameFieldValue("exact", null, null)).toBe(true);
    expect(sameFieldValue("exact", null, "a")).toBe(false);

    expect(sameFieldValue("number", 3.5, "3.50")).toBe(true);
    expect(sameFieldValue("number", 3, 3.5)).toBe(false);
    expect(sameFieldValue("number", null, null)).toBe(true);
    expect(sameFieldValue("number", null, 0)).toBe(false);
    expect(sameFieldValue("number", 0, null)).toBe(false);

    expect(sameFieldValue("date", "2030-06-10", new Date("2030-06-10T00:00:00.000Z"))).toBe(true);
    expect(sameFieldValue("date", "2030-06-10", "2030-06-11")).toBe(false);
    expect(sameFieldValue("date", null, null)).toBe(true);
    expect(sameFieldValue("date", null, "2030-06-10")).toBe(false);

    expect(TASK_FIELDS.storyPoints.comparison).toBe("number");
    expect(TASK_FIELDS.dueDate.comparison).toBe("date");
  });

  it("names what the activity resolves each reference field to", () => {
    expect(
      TASK_HISTORY_FIELDS.flatMap((field) => {
        const reference = fieldReference(field);
        return reference === undefined ? [] : [[field, reference]];
      }),
    ).toEqual([
      ["assigneeTeamId", "teams"],
      ["assigneeAccountId", "accounts"],
      ["epicId", "epics"],
      ["parentId", "tasks"],
      ["sprintId", "sprints"],
    ]);
    expect(fieldReference("someday")).toBeUndefined();
  });
});
