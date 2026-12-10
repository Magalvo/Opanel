"use client";

import { type ReactNode, useId, useState } from "react";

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
import { Input } from "@/components/ui/input";
import { ApiFailure } from "@/lib/api-client";
import type { MessageKey } from "@/lib/i18n";
import { problemSentenceKey } from "@/lib/i18n/problem-sentence";
import { createTeamRequestSchema } from "@/lib/schemas/teams";

/**
 * A button that opens a dialog asking for a team's name, used to create and to rename a
 * team. `onSubmit` sends the name; an `ApiFailure` it throws is shown in the dialog.
 */
export function TeamNameDialog({
  trigger,
  title,
  description,
  submitLabel,
  initialName = "",
  onSubmit,
}: Readonly<{
  trigger: ReactNode;
  title: string;
  description: string;
  submitLabel: string;
  initialName?: string;
  onSubmit: (name: string) => Promise<void>;
}>) {
  const { t } = useInterfaceLanguage();
  const fieldId = useId();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(initialName);
  const [error, setError] = useState<MessageKey | null>(null);
  const [formError, setFormError] = useState<MessageKey | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    const parsed = createTeamRequestSchema.safeParse({ name });
    if (!parsed.success) {
      setError(name.trim() === "" ? "teams.field.nameRequired" : "teams.field.nameTooLong");
      return;
    }
    setError(null);
    setPending(true);
    try {
      await onSubmit(parsed.data.name);
      setOpen(false);
    } catch (failure) {
      if (failure instanceof ApiFailure && failure.code === "team_name_taken") {
        // Said at the name field.
        setError("problems.team_name_taken");
      } else if (failure instanceof ApiFailure && failure.status === 400) {
        setError(name.trim() === "" ? "teams.field.nameRequired" : "teams.field.nameTooLong");
        setFormError("teams.field.check");
      } else {
        setFormError(problemSentenceKey(failure, { fallback: "teams.field.failed" }));
      }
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
          setName(initialName);
          setError(null);
          setFormError(null);
        }
      }}
    >
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <form onSubmit={(event) => void submit(event)} className="grid gap-4" noValidate>
          <div className="grid gap-1.5">
            <label htmlFor={fieldId} className="text-sm font-medium">
              {t("teams.field.name")}
            </label>
            <Input
              id={fieldId}
              value={name}
              onChange={(event) => {
                setName(event.target.value);
              }}
              aria-invalid={error === null ? undefined : true}
              aria-describedby={error === null ? undefined : `${fieldId}-error`}
              autoComplete="off"
            />
            {error !== null && (
              <p id={`${fieldId}-error`} className="text-sm text-destructive">
                {t(error)}
              </p>
            )}
          </div>
          {formError !== null && (
            <p role="alert" className="text-sm text-destructive">
              {t(formError)}
            </p>
          )}
          <DialogFooter>
            <Button type="submit" disabled={pending}>
              {submitLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
