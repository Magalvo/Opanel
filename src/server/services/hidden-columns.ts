import { sql } from "drizzle-orm";

import type { HiddenColumns, ReplaceHiddenColumnsRequest } from "@/lib/schemas/hidden-columns";
import { type Actor, requirePermission } from "@/server/auth/actor";
import { type Database, getDb } from "@/server/db/client";
import { hiddenBoardColumns } from "@/server/db/schema";
import { forbidden, invalidRequest, notFound } from "@/server/http/errors";

import { recordAudit } from "./audit";
import { findProjectRef } from "./projects";

type Executor = Pick<Database, "execute">;

interface BoardColumnRow extends Record<string, unknown> {
  id: string;
  hidden: boolean;
}

/**
 * A person's own board view (WT-30 decisions 2 and 3): a human who may read projects and
 * can see this one. An agent has no board, so nothing to hide. A project the person cannot
 * see is answered as the board answers it, `404`.
 */
async function ownBoard(executor: Executor, actor: Actor, projectRef: string): Promise<string> {
  if (actor.kind !== "human") throw forbidden("Only a person has a board view.");
  requirePermission(actor, "projects:read");
  const project = await findProjectRef(executor, actor, projectRef);
  if (project === undefined) throw notFound("There is no such project.");
  return project.id;
}

/** The project's columns in board order, each with whether the actor hides it. */
async function boardColumns(
  executor: Executor,
  actor: Actor,
  projectId: string,
  { lock = false }: { lock?: boolean } = {},
): Promise<BoardColumnRow[]> {
  return executor.execute<BoardColumnRow>(sql`
    select c.id, (h.column_id is not null) as hidden
    from columns c
    left join hidden_board_columns h
      on h.column_id = c.id and h.account_id = ${actor.accountId}::uuid
    where c.project_id = ${projectId}::uuid
    order by c.position
    ${lock ? sql`for share of c` : sql``}`);
}

/** The ids the actor has stored as hidden, in board order. */
function storedHidden(rows: readonly BoardColumnRow[]): string[] {
  return rows.filter((row) => row.hidden).map((row) => row.id);
}

/**
 * The hidden ids the board uses. When deleted columns leave every remaining column hidden,
 * none is: at least one column always shows (WT-30 decision 5, WS-227 section 4).
 */
function shownHidden(rows: readonly BoardColumnRow[]): string[] {
  const hidden = storedHidden(rows);
  return hidden.length === rows.length ? [] : hidden;
}

function sameIds(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((id, index) => id === b[index]);
}

/** The caller's hidden columns of one project's board, in board order (WS-227). */
export async function readHiddenColumns(
  actor: Actor,
  projectRef: string,
  db: Database = getDb(),
): Promise<HiddenColumns> {
  const projectId = await ownBoard(db, actor, projectRef);
  return { columnIds: shownHidden(await boardColumns(db, actor, projectId)) };
}

/**
 * Replaces the caller's hidden columns of one project's board (WS-227 section 3). The
 * caller's account row is locked, so one person's writes run one at a time and each starts
 * from what the one before stored. The project's columns are locked for share, so none is
 * created or deleted between the check and the write. A change of what is stored is audited
 * with the stored ids before and after; the same set writes nothing.
 */
export async function replaceHiddenColumns(
  actor: Actor,
  projectRef: string,
  input: ReplaceHiddenColumnsRequest,
  db: Database = getDb(),
): Promise<HiddenColumns> {
  return db.transaction(async (tx) => {
    const projectId = await ownBoard(tx, actor, projectRef);
    await tx.execute(
      sql`select 1 from accounts where id = ${actor.accountId}::uuid for no key update`,
    );
    const rows = await boardColumns(tx, actor, projectId, { lock: true });

    const known = new Set(rows.map((row) => row.id));
    const unknown = input.columnIds.flatMap((id, index) =>
      known.has(id)
        ? []
        : [{ path: `columnIds.${String(index)}`, message: "Not a column of this board." }],
    );
    if (unknown.length > 0) throw invalidRequest(unknown);
    const wanted = new Set(input.columnIds);
    if (wanted.size === rows.length) {
      throw invalidRequest([{ path: "columnIds", message: "Leave at least one column shown." }]);
    }

    const from = storedHidden(rows);
    const to = rows.filter((row) => wanted.has(row.id)).map((row) => row.id);
    if (sameIds(from, to)) return { columnIds: to };

    await tx.execute(sql`
      delete from hidden_board_columns h
      using columns c
      where h.column_id = c.id and h.account_id = ${actor.accountId}::uuid
        and c.project_id = ${projectId}::uuid`);
    if (to.length > 0) {
      await tx
        .insert(hiddenBoardColumns)
        .values(to.map((columnId) => ({ accountId: actor.accountId, columnId })));
    }
    await recordAudit(tx, {
      actor,
      action: "account.hidden_columns_changed",
      entity: "account",
      entityId: actor.accountId,
      data: { projectId, from, to },
    });
    return { columnIds: to };
  });
}
