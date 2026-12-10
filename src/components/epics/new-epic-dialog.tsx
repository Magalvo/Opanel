"use client";

import { useState } from "react";

import { useInterfaceLanguage } from "@/components/interface-language";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { ApiFailure, callApi } from "@/lib/api-client";
import type { MessageKey } from "@/lib/i18n";
import { createEpicContract, type CreateEpicRequest, type Epic } from "@/lib/schemas/epics";

import {
  checkEpic,
  type EpicDraft,
  type EpicErrors,
  epicErrorsFrom,
  EpicFields,
} from "./epic-fields";

const EMPTY: EpicDraft = { title: "", description: "", startDate: "", targetDate: "" };

/** "New epic" (WS-039 section 4): only the fields given are sent. */
export function NewEpicDialog({
  projectKey,
  onCreated,
  onFailure,
}: Readonly<{
  projectKey: string;
  onCreated: (epic: Epic) => void;
  onFailure: (failure: unknown, fallback: MessageKey) => void;
}>) {
  const { t } = useInterfaceLanguage();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<EpicDraft>(EMPTY);
  const [errors, setErrors] = useState<EpicErrors>({});
  const [pending, setPending] = useState(false);

  async function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const found = checkEpic(draft);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    const body: CreateEpicRequest = { title: draft.title.trim() };
    if (draft.description !== "") body.description = draft.description;
    if (draft.startDate !== "") body.startDate = draft.startDate;
    if (draft.targetDate !== "") body.targetDate = draft.targetDate;
    setPending(true);
    try {
      const created = await callApi(createEpicContract, {
        params: { projectId: projectKey },
        body,
      });
      setOpen(false);
      onCreated(created);
    } catch (failure) {
      if (failure instanceof ApiFailure && failure.errors.length > 0) {
        setErrors(epicErrorsFrom(failure.errors));
        return;
      }
      if (failure instanceof ApiFailure && failure.code === "project_archived") setOpen(false);
      onFailure(failure, "epics.createFailed");
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) {
          setDraft(EMPTY);
          setErrors({});
        }
      }}
    >
      <DialogTrigger asChild>
        <Button>{t("epics.new.open")}</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{t("epics.new.open")}</DialogTitle>
          <DialogDescription>{t("epics.new.description")}</DialogDescription>
        </DialogHeader>
        <form onSubmit={(event) => void submit(event)} className="grid gap-4" noValidate>
          <EpicFields draft={draft} errors={errors} onChange={setDraft} />
          <DialogFooter>
            <Button type="submit" disabled={pending}>
              {t("epics.new.submit")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
