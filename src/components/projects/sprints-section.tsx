"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";

import { FieldHelp } from "@/components/field-help/field-help";
import { useInterfaceLanguage } from "@/components/interface-language";
import { boardHasTasks } from "@/components/sprints/api";
import { sprintManagementUnavailable } from "@/components/sprints/messages";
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
import { ApiFailure, callApi, conflictCurrent } from "@/lib/api-client";
import { problemSentence } from "@/lib/i18n/problem-sentence";
import { updateProjectContract } from "@/lib/schemas/projects";

import { useProject } from "./project-frame";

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
  const { t } = useInterfaceLanguage();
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
        ? sprintManagementUnavailable(project.archivedAt !== null, t)
        : on
          ? t("projects.settings.sprints.alreadyOn")
          : t("projects.settings.sprints.alreadyOff"),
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
      announce(
        to ? t("projects.settings.sprints.turnedOn") : t("projects.settings.sprints.turnedOff"),
      );
    } catch (failure) {
      const code = failure instanceof ApiFailure ? failure.code : null;
      const current = conflictCurrent(updateProjectContract, failure);
      if (code === "sprint_active") {
        setBlocked(true);
      } else if (current !== null) {
        setProject(current);
        announce(t("projects.settings.conflict"));
      } else {
        announce(
          problemSentence(failure, t, { fallback: "projects.settings.sprints.changeFailed" }),
        );
      }
    } finally {
      setConfirmation(null);
      setPending(false);
    }
  }

  return (
    <section aria-labelledby={`${id}-heading`} className="grid gap-4">
      <h2 ref={heading} id={`${id}-heading`} tabIndex={-1} className="text-lg font-semibold">
        {t("projects.settings.sprints.title")}
      </h2>
      <p id={`${id}-hint`} className="text-sm text-muted-foreground">
        {t("projects.settings.sprints.hint")}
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
            {t("projects.settings.sprints.use")}
          </label>
          <FieldHelp field="useSprints" />
        </div>
      </div>
      {blocked && (
        <p role="alert" className="text-sm text-destructive">
          {`${t("problems.sprint_active")} `}
          <Link href={`/projects/${project.key}`} className="underline underline-offset-4">
            {t("projects.settings.sprints.openBoard")}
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
            <AlertDialogTitle>
              {to
                ? t("projects.settings.sprints.useConfirm")
                : t("projects.settings.sprints.stopConfirm")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {to
                ? boardTasks === null
                  ? t("projects.settings.sprints.reading")
                  : boardTasks
                    ? t("projects.settings.sprints.onWithTasks")
                    : t("projects.settings.sprints.onEmpty")
                : t("projects.settings.sprints.off")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>{t("projects.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              disabled={!canSubmit}
              onClick={(event) => {
                event.preventDefault();
                void change();
              }}
            >
              {to ? t("projects.settings.sprints.use") : t("projects.settings.sprints.stop")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
