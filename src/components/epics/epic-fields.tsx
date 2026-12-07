"use client";

import { useId } from "react";

import { useInterfaceLanguage } from "@/components/interface-language";
import { MarkdownEditor } from "@/components/markdown-editor";
import { Input } from "@/components/ui/input";
import type { MessageKey } from "@/lib/i18n";
import { epicTitleSchema } from "@/lib/schemas/epics";

/** What an epic's form holds; an empty date means "not set". */
export interface EpicDraft {
  title: string;
  description: string;
  startDate: string;
  targetDate: string;
}

/** A catalog key, so an error still on screen follows a change of language. */
export type EpicErrors = Partial<Record<keyof EpicDraft, MessageKey>>;

/** The wire's English date-order rule. It chooses the key; the page never shows it. */
const TARGET_BEFORE_START = "The target date may not be before the start date.";

const FIELD_ERROR_KEYS = {
  title: "epics.field.titleTooLong",
  description: "epics.field.descriptionTooLong",
  startDate: "epics.field.date",
  targetDate: "epics.field.date",
} as const satisfies Record<keyof EpicDraft, MessageKey>;

/** The checks made before any request: a title, and a target not before the start. */
export function checkEpic(draft: EpicDraft): EpicErrors {
  const errors: EpicErrors = {};
  if (!epicTitleSchema.safeParse(draft.title).success) {
    errors.title =
      draft.title.trim() === "" ? "epics.field.titleRequired" : "epics.field.titleTooLong";
  }
  if (draft.startDate !== "" && draft.targetDate !== "" && draft.targetDate < draft.startDate) {
    errors.targetDate = "epics.field.targetBeforeStart";
  }
  return errors;
}

/** The API's field errors, as catalog keys for the form's field names. */
export function epicErrorsFrom(errors: readonly { path: string; message: string }[]): EpicErrors {
  const result: EpicErrors = {};
  for (const error of errors) {
    if (
      error.path === "title" ||
      error.path === "description" ||
      error.path === "startDate" ||
      error.path === "targetDate"
    ) {
      result[error.path] =
        error.path === "targetDate" && error.message === TARGET_BEFORE_START
          ? "epics.field.targetBeforeStart"
          : FIELD_ERROR_KEYS[error.path];
    }
  }
  return result;
}

/** Title, description (with a preview) and the two dates, for creating and editing. */
export function EpicFields({
  draft,
  errors,
  onChange,
}: Readonly<{
  draft: EpicDraft;
  errors: EpicErrors;
  onChange: (draft: EpicDraft) => void;
}>) {
  const id = useId();
  const { t } = useInterfaceLanguage();

  function field(name: "title" | "startDate" | "targetDate", label: string, type: string) {
    const error = errors[name];
    const errorText = error === undefined ? undefined : t(error);
    return (
      <div className="grid min-w-0 gap-1.5">
        <label htmlFor={`${id}-${name}`} className="text-sm font-medium">
          {label}
        </label>
        <Input
          id={`${id}-${name}`}
          type={type}
          value={draft[name]}
          autoComplete="off"
          onChange={(event) => {
            onChange({ ...draft, [name]: event.target.value });
          }}
          aria-invalid={errorText === undefined ? undefined : true}
          aria-describedby={errorText === undefined ? undefined : `${id}-${name}-error`}
        />
        {errorText !== undefined && (
          <p id={`${id}-${name}-error`} className="text-sm text-destructive">
            {errorText}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="grid min-w-0 gap-4">
      {field("title", t("epics.field.title"), "text")}
      <MarkdownEditor
        label={t("epics.field.description")}
        value={draft.description}
        error={errors.description === undefined ? null : t(errors.description)}
        onChange={(description) => {
          onChange({ ...draft, description });
        }}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        {field("startDate", t("epics.field.startDate"), "date")}
        {field("targetDate", t("epics.field.targetDate"), "date")}
      </div>
    </div>
  );
}
