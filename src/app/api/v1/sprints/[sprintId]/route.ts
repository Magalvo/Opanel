import {
  deleteSprintContract,
  getSprintContract,
  updateSprintContract,
} from "@/lib/schemas/sprints";
import { json, noContent, route } from "@/server/http/route";
import { deleteSprint, getSprint, updateSprint } from "@/server/services/sprints";

export const dynamic = "force-dynamic";

export const GET = route(getSprintContract, async ({ params: { sprintId } }, { actor }) => {
  return json(await getSprint(actor, sprintId));
});

export const PATCH = route(
  updateSprintContract,
  async ({ params: { sprintId }, body }, { actor }) => {
    return json(await updateSprint(actor, sprintId, body));
  },
);

export const DELETE = route(deleteSprintContract, async ({ params: { sprintId } }, { actor }) => {
  await deleteSprint(actor, sprintId);

  return noContent();
});
