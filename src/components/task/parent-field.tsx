"use client";

import { SearchIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";

import { taskHref } from "@/components/board/task-card";
import { FieldHelp } from "@/components/field-help/field-help";
import { useInterfaceLanguage } from "@/components/interface-language";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ApiFailure, callApi, conflictCurrent } from "@/lib/api-client";
import type { MessageKey } from "@/lib/i18n";
import { type Task, type TaskListItem, updateTaskContract } from "@/lib/schemas/tasks";

import { searchParents } from "./api";

/** How long the search waits after the last key, as the filter bar does (WS-120). */
const SEARCH_DELAY_MS = 300;

interface ParentFieldProps {
  task: Task;
  projectKey: string;
  editable: boolean;
  busy: boolean;
  setBusy: (busy: boolean) => void;
  onSaved: (task: Task, message: string) => void;
  onConflict: (current: Task) => void;
  onFailure: (failure: unknown, fallback: MessageKey) => void;
}

/**
 * Whether the API refused the chosen task at `parentId` (WS-184): the page says so in its
 * own sentence, never the wire's `message`.
 */
function parentRefused(failure: unknown): boolean {
  return (
    failure instanceof ApiFailure &&
    failure.status === 400 &&
    failure.errors.some((error) => error.path === "parentId")
  );
}

/**
 * A task's parent (WS-135 section 3): a link on a sub-task, with "Remove parent"; a note on
 * a parent, which cannot be a sub-task; "Set parent" on any other task. Each change saves at
 * once, with the task's version, as "Move to" does (question 1).
 */
export function ParentField({
  task,
  projectKey,
  editable,
  busy,
  setBusy,
  onSaved,
  onConflict,
  onFailure,
}: Readonly<ParentFieldProps>) {
  const { t } = useInterfaceLanguage();
  const [choosing, setChoosing] = useState(false);

  async function setParent(
    parentId: string | null,
    message: string,
  ): Promise<MessageKey | "" | null> {
    setBusy(true);
    try {
      onSaved(
        await callApi(updateTaskContract, {
          params: { taskId: task.key },
          body: { parentId, version: task.version },
        }),
        message,
      );
      return null;
    } catch (failure) {
      if (parentRefused(failure)) return "taskPage.problem.parentRefused";
      const current = conflictCurrent(updateTaskContract, failure);
      if (current === null) onFailure(failure, "taskPage.failed.parent");
      else onConflict(current);
      return "";
    } finally {
      setBusy(false);
    }
  }

  let value: React.ReactNode;
  if (task.parent !== null) {
    const { parent } = task;
    value = (
      <span className="inline-flex flex-wrap items-center gap-2">
        <span>
          {t("taskPage.parent.subtaskOf")}{" "}
          <Link
            href={taskHref(parent.key)}
            className="underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <span className="font-mono text-xs">{parent.key}</span> {parent.title}
          </Link>
        </span>
        {editable && (
          <Button
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={() => void setParent(null, t("taskPage.status.parentRemoved"))}
          >
            {t("taskPage.parent.remove")}
          </Button>
        )}
      </span>
    );
  } else if (task.subtasks !== null) {
    value = t("taskPage.parent.hasSubtasks");
  } else if (editable) {
    value = (
      <Button
        variant="outline"
        size="sm"
        disabled={busy}
        onClick={() => {
          setChoosing(true);
        }}
      >
        {t("taskPage.parent.set")}
      </Button>
    );
  } else {
    value = t("taskPage.value.noParent");
  }

  return (
    <div className="grid grid-cols-[auto_1fr] items-center gap-x-4 text-sm">
      <span className="flex items-center gap-1 text-muted-foreground">
        <span>{t("taskPage.field.parent")}</span>
        {editable && <FieldHelp field="parent" />}
      </span>
      <div className="min-w-0 break-words">{value}</div>
      {choosing && (
        <ParentDialog
          task={task}
          projectKey={projectKey}
          busy={busy}
          onClose={() => {
            setChoosing(false);
          }}
          onChoose={async (choice) => {
            const refused = await setParent(
              choice.id,
              t("taskPage.status.nowSubtaskOf", { key: choice.key }),
            );
            if (refused === null || refused === "") setChoosing(false);
            return refused;
          }}
        />
      )}
    </div>
  );
}

/** Finds a task of the project to be the parent, by key or words (WS-135 section 3). */
function ParentDialog({
  task,
  projectKey,
  busy,
  onClose,
  onChoose,
}: Readonly<{
  task: Task;
  projectKey: string;
  busy: boolean;
  onClose: () => void;
  /** Answers the API's refusal to show, or null when it saved, `""` when shown elsewhere. */
  onChoose: (choice: TaskListItem) => Promise<MessageKey | "" | null>;
}>) {
  const id = useId();
  const { t } = useInterfaceLanguage();
  const [q, setQ] = useState("");
  const [results, setResults] = useState<readonly TaskListItem[] | null>(null);
  // A catalog key, so the sentence follows a switch of language.
  const [error, setError] = useState<MessageKey | null>(null);
  const latest = useRef(0);

  useEffect(() => {
    const words = q.trim();
    if (!/[\p{L}\p{N}]/u.test(words)) return;
    const timer = setTimeout(() => {
      latest.current += 1;
      const asked = latest.current;
      searchParents(projectKey, words).then(
        (page) => {
          if (asked === latest.current) setResults(page.items);
        },
        () => {
          if (asked === latest.current) setError("taskPage.failed.search");
        },
      );
    }, SEARCH_DELAY_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [q, projectKey]);

  // The task itself is never offered; sub-tasks are left out by the search (`parentId=none`).
  const offered = (results ?? []).filter((item) => item.id !== task.id);

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("taskPage.parent.dialogTitle", { key: task.key })}</DialogTitle>
          <DialogDescription>{t("taskPage.parent.dialogDescription")}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-2">
          <label htmlFor={`${id}-q`} className="text-sm font-medium">
            {t("taskPage.search.find")}
          </label>
          <div className="relative">
            <SearchIcon
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-2 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              id={`${id}-q`}
              type="search"
              value={q}
              placeholder={t("taskPage.search.placeholder")}
              className="pl-8"
              onChange={(event) => {
                setQ(event.target.value);
                setError(null);
              }}
            />
          </div>
          {error !== null && (
            <p role="alert" className="text-sm text-destructive">
              {t(error)}
            </p>
          )}
          {results !== null && offered.length === 0 && (
            <p className="text-sm text-muted-foreground">{t("taskPage.search.none")}</p>
          )}
          {offered.length > 0 && (
            <ul className="grid max-h-64 gap-1 overflow-y-auto">
              {offered.map((item) => (
                <li key={item.id}>
                  <Button
                    variant="ghost"
                    className="h-auto w-full justify-start text-left whitespace-normal"
                    disabled={busy}
                    onClick={() => {
                      void onChoose(item).then((refused) => {
                        if (refused !== null && refused !== "") setError(refused);
                      });
                    }}
                  >
                    <span className="font-mono text-xs">{item.key}</span> {item.title}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
