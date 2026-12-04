"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";

import { FieldHelp } from "@/components/field-help/field-help";
import { boardHasTasks } from "@/components/sprints/api";
import { SPRINT_ACTIVE, sprintManagementUnavailable } from "@/components/sprints/messages";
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
import { Switch } from "@/components/ui/switch";
import { ApiFailure, callApi } from "@/lib/api-client";
import { projectSchema, updateProjectContract } from "@/lib/schemas/projects";

import { useProject } from "./project-frame";

const CONFLICT =
  "Someone else changed this project. Their version is shown; make your change again.";

const ON_WITH_TASKS =
  "Tasks on the board become 'Sprint 1', with their parents and sub-tasks, active from today " +
  "for 14 days. You can rename it and change its dates in the backlog.";
const ON_EMPTY = "No sprint is created.";
const OFF =
  "Done tasks of completed sprints come back to the board, and planned sprints are kept for " +
  "later.";

/**
 * The "Sprints" setting (WS-144 section 3): a switch that turns sprints on or off after a
 * confirmation saying what happens to the board's tasks. Everyone who reads the settings
 * sees it; it changes with `sprints:manage` on a project that is not archived. The frame
 * reads the project again on `project.changed`, so the switch follows other people.
 */
export function SprintsSection({
  announce,
  readOnly,
}: Readonly<{ announce: (message: string) => void; readOnly: boolean }>) {
  const id = useId();
  const { project, setProject } = useProject();
  const on = project.sprintsEnabled;
  const toggle = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [confirmation, setConfirmation] = useState<{
    to: boolean;
    boardTasks: boolean | null;
  } | null>(null);
  const [dismissed, setDismissed] = useState<string | null>(null);
  const [blocked, setBlocked] = useState(false);
  const [pending, setPending] = useState(false);

  if (confirmation !== null && !pending && (readOnly || confirmation.to === on)) {
    setConfirmation(null);
    setDismissed(
      readOnly
        ? sprintManagementUnavailable(project.archivedAt !== null)
        : on
          ? "Sprints were already turned on."
          : "Sprints were already turned off.",
    );
  }

  useEffect(() => {
    if (dismissed !== null) announce(dismissed);
  }, [announce, dismissed]);

  function ask(to: boolean) {
    const opened = { to, boardTasks: null };
    setConfirmation(opened);
    setDismissed(null);
    if (!to) return;
    const show = (boardTasks: boolean) => {
      setConfirmation((current) => (current === opened ? { to, boardTasks } : current));
    };
    void boardHasTasks(project.key).then(show, () => {
      show(true);
    });
  }

  const to = confirmation?.to ?? !on;
  const boardTasks = confirmation?.boardTasks ?? null;
  const canSubmit =
    confirmation !== null && !readOnly && !pending && to !== on && (!to || boardTasks !== null);

  async function change() {
    if (!canSubmit) return;
    setPending(true);
    setBlocked(false);
    try {
      setProject(
        await callApi(updateProjectContract, {
          params: { projectId: project.key },
          body: { sprintsEnabled: to, version: project.version },
        }),
      );
      announce(to ? "Sprints are on." : "Sprints are off.");
    } catch (failure) {
      const code = failure instanceof ApiFailure ? failure.code : null;
      const current =
        failure instanceof ApiFailure && code === "version_conflict"
          ? projectSchema.safeParse((failure.body as { current?: unknown } | null)?.current)
          : null;
      if (code === "sprint_active") {
        setBlocked(true);
      } else if (current?.success) {
        setProject(current.data);
        announce(CONFLICT);
      } else if (code === "project_archived") {
        announce("The project is archived.");
      } else {
        announce("Could not change the setting. Try again.");
      }
    } finally {
      setConfirmation(null);
      setPending(false);
    }
  }

  return (
    <section aria-labelledby={`${id}-heading`} className="grid gap-4">
      <h2 ref={heading} id={`${id}-heading`} tabIndex={-1} className="text-lg font-semibold">
        Sprints
      </h2>
      <p id={`${id}-hint`} className="text-sm text-muted-foreground">
        Work in time-boxed sprints: the board shows the active sprint, and the backlog groups the
        tasks by sprint.
      </p>
      <div className="flex items-center gap-3">
        <Switch
          ref={toggle}
          id={`${id}-switch`}
          checked={on}
          disabled={readOnly || pending}
          aria-describedby={`${id}-hint`}
          onCheckedChange={ask}
        />
        <div className="flex items-center gap-1">
          <label htmlFor={`${id}-switch`} className="text-sm font-medium">
            Use sprints
          </label>
          <FieldHelp field="useSprints" />
        </div>
      </div>
      {blocked && (
        <p role="alert" className="text-sm text-destructive">
          {`${SPRINT_ACTIVE} `}
          <Link href={`/projects/${project.key}`} className="underline underline-offset-4">
            Open the board
          </Link>
        </p>
      )}
      <AlertDialog
        key={dismissed === null ? "confirm" : "dismissed"}
        open={confirmation !== null}
        onOpenChange={(open) => {
          if (!open && !pending) setConfirmation(null);
        }}
      >
        <AlertDialogContent
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (toggle.current !== null && !toggle.current.disabled) toggle.current.focus();
            else heading.current?.focus();
          }}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>{to ? "Use sprints?" : "Stop using sprints?"}</AlertDialogTitle>
            <AlertDialogDescription>
              {to
                ? boardTasks === null
                  ? "Reading the board…"
                  : boardTasks
                    ? ON_WITH_TASKS
                    : ON_EMPTY
                : OFF}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={!canSubmit}
              onClick={(event) => {
                event.preventDefault();
                void change();
              }}
            >
              {to ? "Use sprints" : "Stop using sprints"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
