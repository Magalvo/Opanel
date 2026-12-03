import { createCommentContract, listCommentsContract } from "@/lib/schemas/comments";
import { json, route } from "@/server/http/route";
import { createComment, listComments } from "@/server/services/comments";

export const dynamic = "force-dynamic";

export const GET = route(listCommentsContract, async ({ params: { taskId }, query }, { actor }) => {
  return json(await listComments(actor, taskId, query));
});

export const POST = route(
  createCommentContract,
  async ({ params: { taskId }, body }, { actor }) => {
    return json(await createComment(actor, taskId, body), 201);
  },
);
