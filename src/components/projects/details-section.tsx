"use client";

import { useEffect, useId, useRef, useState } from "react";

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
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ApiFailure, callApi, conflictCurrent } from "@/lib/api-client";
import {
  archiveProjectContract,
  projectNameSchema,
  unarchiveProjectContract,
  updateProjectContract,
} from "@/lib/schemas/projects";

import { useProjectEventListener } from "./project-events";
import { useProject } from "./project-frame";

/** Name and description, archive and unarchive (WS-036 section 5). */
export function DetailsSection({ announce }: Readonly<{ announce: (message: string) => void }>) {
  const id = useId();
  const { t } = useInterfaceLanguage();
  const { project, setProject } = useProject();
  const archived = project.archivedAt !== null;
  const [name, setName] = useState(project.name);
  const [description, setDescription] = useState(project.description);
  const [version, setVersion] = useState(project.version);
  const [nameError, setNameError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [confirmingArchive, setConfirmingArchive] = useState(false);

  // Archiving swaps "Archive project" for "Unarchive project" and back. When the swap comes
  // from this page, the focus moves to the button that replaced the one used, instead of
  // falling to the body (WS-129 section 2); a live update from someone else moves nothing.
  const archiveButton = useRef<HTMLButtonElement>(null);
  const unarchiveButton = useRef<HTMLButtonElement>(null);
  const focusAfterSwap = useRef(false);
  useEffect(() => {
    if (!focusAfterSwap.current) return;
    focusAfterSwap.current = false;
    (archived ? unarchiveButton : archiveButton).current?.focus();
  }, [archived]);

  // Live (WS-049 section 5): the frame sets a project someone else changed. The form takes
  // it unless it has unsaved edits; then it keeps them and its version, so the next save
  // gets the conflict and shows their version first.
  const [basedOn, setBasedOn] = useState(project);
  const [keepEdits, setKeepEdits] = useState(false);
  const dirty = name !== basedOn.name || description !== basedOn.description;
  useProjectEventListener({
    onEvent: (event) => {
      if (event.type !== "project.changed" || event.version <= version || !dirty) return;
      setKeepEdits(true);
      announce(t("projects.settings.details.changedWhileEditing"));
    },
  });
  if (basedOn !== project) {
    setBasedOn(project);
    if (keepEdits && project.version > version) {
      setKeepEdits(false);
    } else if (project.version > version) {
      setName(project.name);
      setDescription(project.description);
      setVersion(project.version);
    }
  }

  function show(current: typeof project) {
    setProject(current);
    setName(current.name);
    setDescription(current.description);
    setVersion(current.version);
  }

  async function save(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!projectNameSchema.safeParse(name).success) {
      setNameError(
        name.trim() === "" ? t("projects.field.nameRequired") : t("projects.field.nameTooLong"),
      );
      return;
    }
    setNameError(null);
    setPending(true);
    try {
      show(
        await callApi(updateProjectContract, {
          params: { projectId: project.key },
          body: { name, description, version },
        }),
      );
      announce(t("projects.settings.saved"));
    } catch (failure) {
      const current = conflictCurrent(updateProjectContract, failure);
      if (current !== null) {
        show(current);
        announce(t("projects.settings.conflict"));
      } else if (failure instanceof ApiFailure && failure.code === "project_archived") {
        announce(t("projects.archivedProblem"));
      } else {
        announce(t("projects.settings.saveFailed"));
      }
    } finally {
      setPending(false);
    }
  }

  async function archive(to: boolean) {
    try {
      const params = { projectId: project.key };
      const current = await (to
        ? callApi(archiveProjectContract, { params })
        : callApi(unarchiveProjectContract, { params }));
      focusAfterSwap.current = (current.archivedAt !== null) !== archived;
      show(current);
      announce(
        t(to ? "projects.settings.details.archived" : "projects.settings.details.unarchived", {
          key: project.key,
        }),
      );
    } catch {
      announce(
        t(
          to
            ? "projects.settings.details.archiveFailed"
            : "projects.settings.details.unarchiveFailed",
        ),
      );
    }
  }

  return (
    <section aria-labelledby={`${id}-heading`} className="grid gap-4">
      <h2 id={`${id}-heading`} className="text-lg font-semibold">
        {t("projects.settings.details.title")}
      </h2>
      <form onSubmit={(event) => void save(event)} className="grid gap-4" noValidate>
        <div className="grid gap-1.5">
          <label htmlFor={`${id}-name`} className="text-sm font-medium">
            {t("projects.field.name")}
          </label>
          <Input
            id={`${id}-name`}
            value={name}
            disabled={archived}
            onChange={(event) => {
              setName(event.target.value);
            }}
            aria-invalid={nameError === null ? undefined : true}
            aria-describedby={nameError === null ? undefined : `${id}-name-error`}
            autoComplete="off"
          />
          {nameError !== null && (
            <p id={`${id}-name-error`} className="text-sm text-destructive">
              {nameError}
            </p>
          )}
        </div>
        <div className="grid gap-1.5">
          <label htmlFor={`${id}-description`} className="text-sm font-medium">
            {t("projects.field.description")}
          </label>
          <Textarea
            id={`${id}-description`}
            value={description}
            disabled={archived}
            onChange={(event) => {
              setDescription(event.target.value);
            }}
            aria-describedby={`${id}-description-hint`}
          />
          <p id={`${id}-description-hint`} className="text-xs text-muted-foreground">
            {t("projects.settings.details.markdown")}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={archived || pending}>
            {t("projects.save")}
          </Button>
          {archived ? (
            <Button
              ref={unarchiveButton}
              type="button"
              variant="outline"
              onClick={() => void archive(false)}
            >
              {t("projects.settings.details.unarchive")}
            </Button>
          ) : (
            <Button
              ref={archiveButton}
              type="button"
              variant="destructive"
              onClick={() => {
                setConfirmingArchive(true);
              }}
            >
              {t("projects.settings.details.archive")}
            </Button>
          )}
        </div>
      </form>
      <AlertDialog open={confirmingArchive} onOpenChange={setConfirmingArchive}>
        <AlertDialogContent
          onCloseAutoFocus={(event) => {
            // Opened without a trigger: back to "Archive project", or to "Unarchive project"
            // if the archive was answered before the dialog finished closing.
            event.preventDefault();
            (unarchiveButton.current ?? archiveButton.current)?.focus();
          }}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("projects.settings.details.archiveConfirm", { key: project.key })}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t("projects.settings.details.archiveExplain")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("projects.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setConfirmingArchive(false);
                void archive(true);
              }}
            >
              {t("projects.settings.details.archiveAction")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
