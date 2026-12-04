// The backlog's API port adapter at a fake `fetch` (WS-163): the paging of its list, moved
// here from the hook's tests under its name.
import { beforeEach, describe, expect, it } from "vitest";

import { page, task } from "@/components/board/test-data";
import { installFetch, on } from "@/components/fake-api";
import type { TaskSummary } from "@/lib/schemas/tasks";

import { backlogPort } from "./api";

const BACKLOG = "GET /api/v1/projects/OPA/backlog?limit=100";

function inBacklog(number: number): TaskSummary {
  return task(number, "", { columnId: null });
}

beforeEach(() => {
  installFetch();
});

describe("backlogPort: loading", () => {
  it("follows nextCursor until it is null", async () => {
    on(BACKLOG, page([inBacklog(1)], "c1"));
    on(`${BACKLOG}&cursor=c1`, page([inBacklog(2)], "c 2"));
    on(`${BACKLOG}&cursor=c%202`, page([inBacklog(3)]));

    const tasks = await backlogPort("OPA").backlog();

    expect(tasks.map((item) => item.key)).toEqual(["OPA-1", "OPA-2", "OPA-3"]);
  });
});
