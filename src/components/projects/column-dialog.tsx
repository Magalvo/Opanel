"use client";

import { useId, useState } from "react";

import { FieldHelp } from "@/components/field-help/field-help";
import { useInterfaceLanguage } from "@/components/interface-language";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { type ColumnCategory, columnCategorySchema, columnNameSchema } from "@/lib/schemas/columns";

import { CATEGORY_KEYS } from "./categories";

export interface ColumnDraft {
  name: string;
  category: ColumnCategory;
}

/**
 * The dialog that asks for a column's name and category, to add or to edit a column. It
 * closes once `onSubmit` has finished; the caller announces the outcome.
 */
export function ColumnDialog({
  open,
  onOpenChange,
  title,
  submitLabel,
  initial,
  onSubmit,
  returnFocusTo,
}: Readonly<{
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  submitLabel: string;
  initial: ColumnDraft;
  onSubmit: (draft: ColumnDraft) => Promise<void>;
  /** Where the focus goes when the dialog closes, asked at that moment (WS-129). */
  returnFocusTo: () => HTMLElement | null;
}>) {
  const id = useId();
  const { t } = useInterfaceLanguage();
  const [name, setName] = useState(initial.name);
  const [category, setCategory] = useState<ColumnCategory>(initial.category);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = columnNameSchema.safeParse(name);
    if (!parsed.success) {
      setError(
        name.trim() === "" ? t("projects.field.nameRequired") : t("projects.field.nameTooLong"),
      );
      return;
    }
    setError(null);
    setPending(true);
    try {
      await onSubmit({ name: parsed.data, category });
    } finally {
      setPending(false);
      onOpenChange(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        onCloseAutoFocus={(event) => {
          // Opened without a trigger, so Radix would move the focus to the body.
          event.preventDefault();
          returnFocusTo()?.focus();
        }}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{t("projects.settings.columns.doneCounts")}</DialogDescription>
        </DialogHeader>
        <form onSubmit={(event) => void submit(event)} className="grid gap-4" noValidate>
          <div className="grid gap-1.5">
            <label htmlFor={`${id}-name`} className="text-sm font-medium">
              {t("projects.field.name")}
            </label>
            <Input
              id={`${id}-name`}
              value={name}
              onChange={(event) => {
                setName(event.target.value);
              }}
              aria-invalid={error === null ? undefined : true}
              aria-describedby={error === null ? undefined : `${id}-name-error`}
              autoComplete="off"
            />
            {error !== null && (
              <p id={`${id}-name-error`} className="text-sm text-destructive">
                {error}
              </p>
            )}
          </div>
          <div className="grid gap-1.5">
            <div className="flex items-center gap-1">
              <label htmlFor={`${id}-category`} className="text-sm font-medium">
                {t("projects.settings.columns.category")}
              </label>
              <FieldHelp field="columnCategory" />
            </div>
            <select
              id={`${id}-category`}
              value={category}
              onChange={(event) => {
                setCategory(columnCategorySchema.parse(event.target.value));
              }}
              className="h-8 w-full rounded-lg border border-input bg-transparent px-2 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm dark:bg-input/30"
            >
              {columnCategorySchema.options.map((option) => (
                <option key={option} value={option}>
                  {t(CATEGORY_KEYS[option])}
                </option>
              ))}
            </select>
          </div>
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
