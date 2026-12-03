import { submitBugReportContract } from "@/lib/schemas/bug-reports";
import { json, route } from "@/server/http/route";
import { fileBugReport } from "@/server/services/bug-reports";

export const dynamic = "force-dynamic";

// The bug report endpoint (canonical doc 0001 section 5, WS-089): `201` for a new bug,
// `200` for a report counted on an open one.
export const POST = route(
  submitBugReportContract,
  async ({ params: { projectId }, body }, { actor }) => {
    const answer = await fileBugReport(actor, projectId, body);

    return json(answer, answer.outcome === "created" ? 201 : 200);
  },
);
