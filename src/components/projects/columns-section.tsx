"use client";

import { ArrowDownIcon, ArrowUpIcon, PencilIcon, Trash2Icon } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState } from "react";

import { useInterfaceLanguage } from "@/components/interface-language";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ApiFailure, callApi } from "@/lib/api-client";
import type { MessageKey } from "@/lib/i18n";
import {
  type Column,
  createColumnContract,
  deleteColumnContract,
  listColumnsContract,
  moveColumnContract,
  updateColumnContract,
} from "@/lib/schemas/columns";

import { CATEGORY_KEYS } from "./categories";
import { ColumnDialog, type ColumnDraft } from "./column-dialog";
import { useProjectEventListener } from "./project-events";
import { useProject } from "./project-frame";

// The catalog's sentence for each problem code a column change can meet (WT-22 decision 7).
const MESSAGES: Readonly<Record<string, MessageKey>> = {
  last_done_column: "projects.settings.columns.lastDone",
  column_not_empty: "projects.settings.columns.notEmpty",
  version_conflict: "projects.settings.columns.conflict",
  project_archived: "projects.archivedProblem",
};

function explain(failure: unknown, fallback: MessageKey): MessageKey {
  if (!(failure instanceof ApiFailure) || failure.code === null) return fallback;
  return MESSAGES[failure.code] ?? fallback;
}

/** A project's columns in board order: add, edit, move, delete (WS-036 section 5). */
export function ColumnsSection({
  announce,
  readOnly,
}: Readonly<{ announce: (message: string) => void; readOnly: boolean }>) {
  const id = useId();
  const { t } = useInterfaceLanguage();
  const { project } = useProject();
  const projectKey = project.key;
  const list = useRef<HTMLDivElement>(null);
  const [columns, setColumns] = useState<Column[] | null>(null);
  const [failedToLoad, setFailedToLoad] = useState(false);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Column | null>(null);
  const [deleting, setDeleting] = useState<Column | null>(null);
  // Where the focus goes when a dialog closes: the button that opened it, or "Add column"
  // once that button is gone (WS-129 section 2). One dialog is open at a time.
  const addButton = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const returnFocus = useCallback(
    () => (opener.current?.isConnected === true ? opener.current : addButton.current),
    [],
  );

  const reload = useCallback(async () => {
    try {
      setColumns((await callApi(listColumnsContract, { params: { projectId: projectKey } })).items);
      setFailedToLoad(false);
    } catch {
      setFailedToLoad(true);
    }
  }, [projectKey]);

  useEffect(() => {
    let cancelled = false;
    callApi(listColumnsContract, { params: { projectId: projectKey } }).then(
      (loaded) => {
        if (!cancelled) setColumns(loaded.items);
      },
      () => {
        if (!cancelled) setFailedToLoad(true);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [projectKey]);

  // Live (WS-049 section 5): someone else's column change, or a reconnect, reads the list
  // again. An open add or edit dialog is not touched.
  useProjectEventListener({
    onEvent: (event) => {
      if (event.type === "column.changed") void reload();
    },
    onReconnect: () => void reload(),
  });

  /** Runs a change, announces its outcome and reads the list again either way. */
  async function change(run: () => Promise<unknown>, success: string, fallback: MessageKey) {
    try {
      await run();
      announce(success);
    } catch (failure) {
      announce(t(explain(failure, fallback)));
    }
    await reload();
  }

  async function move(column: Column, afterColumnId: string | null, direction: "up" | "down") {
    await change(
      () =>
        callApi(moveColumnContract, {
          params: { columnId: column.id },
          body: { afterColumnId, version: column.version },
        }),
      t(
        direction === "up"
          ? "projects.settings.columns.movedUp"
          : "projects.settings.columns.movedDown",
        { name: column.name },
      ),
      "projects.settings.columns.moveFailed",
    );
    // Keep the keyboard where it was: on the moved column, if it can still move that way.
    const buttons = list.current?.querySelectorAll<HTMLButtonElement>("button[aria-label]") ?? [];
    const again = [...buttons].find(
      (button) =>
        button.getAttribute("aria-label") === moveLabel(column, direction) ||
        button.getAttribute("aria-label") === editLabel(column),
    );
    again?.focus();
  }

  function moveLabel(column: Column, direction: "up" | "down"): string {
    return t(
      direction === "up"
        ? "projects.settings.columns.moveUp"
        : "projects.settings.columns.moveDown",
      { name: column.name },
    );
  }

  function editLabel(column: Column): string {
    return t("projects.settings.columns.edit", { name: column.name });
  }

  return (
    <section aria-labelledby={`${id}-heading`} className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id={`${id}-heading`} className="text-lg font-semibold">
          {t("projects.settings.columns.title")}
        </h2>
        <Button
          ref={addButton}
          variant="outline"
          disabled={readOnly || columns === null}
          onClick={(event) => {
            opener.current = event.currentTarget;
            setAdding(true);
          }}
        >
          {t("projects.settings.columns.add")}
        </Button>
      </div>

      {failedToLoad && (
        <div className="flex items-center gap-2">
          <p role="alert" className="text-sm text-destructive">
            {t("projects.settings.columns.loadFailed")}
          </p>
          <Button variant="outline" size="sm" onClick={() => void reload()}>
            {t("projects.retry")}
          </Button>
        </div>
      )}
      {columns === null && !failedToLoad && (
        <p className="text-sm text-muted-foreground">{t("projects.settings.columns.loading")}</p>
      )}

      {columns !== null && (
        <div ref={list}>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("projects.settings.columns.column")}</TableHead>
                <TableHead>{t("projects.settings.columns.category")}</TableHead>
                <TableHead className="w-40 text-right">{t("projects.actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {columns.map((column, index) => {
                const before = columns[index - 1];
                const after = columns[index + 1];
                return (
                  <TableRow key={column.id}>
                    <TableCell className="max-w-0 truncate">{column.name}</TableCell>
                    <TableCell>{t(CATEGORY_KEYS[column.category])}</TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={editLabel(column)}
                          disabled={readOnly}
                          onClick={(event) => {
                            opener.current = event.currentTarget;
                            setEditing(column);
                          }}
                        >
                          <PencilIcon aria-hidden="true" />
                        </Button>
                        {before === undefined ? (
                          <span className="size-7" />
                        ) : (
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={moveLabel(column, "up")}
                            disabled={readOnly}
                            onClick={() => void move(column, columns[index - 2]?.id ?? null, "up")}
                          >
                            <ArrowUpIcon aria-hidden="true" />
                          </Button>
                        )}
                        {after === undefined ? (
                          <span className="size-7" />
                        ) : (
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={moveLabel(column, "down")}
                            disabled={readOnly}
                            onClick={() => void move(column, after.id, "down")}
                          >
                            <ArrowDownIcon aria-hidden="true" />
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={t("projects.settings.columns.remove", { name: column.name })}
                          disabled={readOnly}
                          onClick={(event) => {
                            opener.current = event.currentTarget;
                            setDeleting(column);
                          }}
                        >
                          <Trash2Icon aria-hidden="true" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {adding && (
        <ColumnDialog
          open
          onOpenChange={setAdding}
          returnFocusTo={returnFocus}
          title={t("projects.settings.columns.addTitle")}
          submitLabel={t("projects.settings.columns.add")}
          initial={{ name: "", category: "todo" }}
          onSubmit={(draft: ColumnDraft) =>
            change(
              () =>
                callApi(createColumnContract, { params: { projectId: projectKey }, body: draft }),
              t("projects.settings.columns.added", { name: draft.name }),
              "projects.settings.columns.addFailed",
            )
          }
        />
      )}

      {editing !== null && (
        <ColumnDialog
          open
          onOpenChange={(open) => {
            if (!open) setEditing(null);
          }}
          returnFocusTo={returnFocus}
          title={t("projects.settings.columns.editTitle")}
          submitLabel={t("projects.save")}
          initial={{ name: editing.name, category: editing.category }}
          onSubmit={(draft: ColumnDraft) =>
            change(
              () =>
                callApi(updateColumnContract, {
                  params: { columnId: editing.id },
                  body: { ...draft, version: editing.version },
                }),
              t("projects.settings.columns.saved", { name: draft.name }),
              "projects.settings.columns.saveFailed",
            )
          }
        />
      )}

      <AlertDialog
        open={deleting !== null}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
      >
        {deleting !== null && (
          <AlertDialogContent
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              returnFocus()?.focus();
            }}
          >
            <AlertDialogHeader>
              <AlertDialogTitle>
                {t("projects.settings.columns.deleteConfirm", { name: deleting.name })}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {t("projects.settings.columns.deleteExplain")}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{t("projects.cancel")}</AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                onClick={() => {
                  const column = deleting;
                  // The row goes away: the focus goes to "Add column".
                  opener.current = addButton.current;
                  setDeleting(null);
                  void change(
                    () => callApi(deleteColumnContract, { params: { columnId: column.id } }),
                    t("projects.settings.columns.deleted", { name: column.name }),
                    "projects.settings.columns.deleteFailed",
                  );
                }}
              >
                {t("projects.delete")}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        )}
      </AlertDialog>
    </section>
  );
}
