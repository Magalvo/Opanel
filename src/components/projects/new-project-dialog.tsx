"use client";

import { useRouter } from "next/navigation";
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
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ApiFailure, callApi } from "@/lib/api-client";
import { problemSentence } from "@/lib/i18n/problem-sentence";
import { createProjectContract, createProjectRequestSchema } from "@/lib/schemas/projects";

type Field = "key" | "name" | "description";

/** "New project" and its dialog (WS-036). On success the browser goes to the project. */
export function NewProjectDialog() {
  const router = useRouter();
  const id = useId();
  const { t } = useInterfaceLanguage();
  const [open, setOpen] = useState(false);
  const [key, setKey] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    const parsed = createProjectRequestSchema.safeParse({
      key,
      name,
      ...(description === "" ? {} : { description }),
    });
    if (!parsed.success) {
      const failed = new Set(parsed.error.issues.map((issue) => issue.path[0]));
      setErrors({
        ...(failed.has("key") ? { key: t("projects.new.keyRule") } : {}),
        ...(failed.has("name")
          ? {
              name:
                name.trim() === ""
                  ? t("projects.field.nameRequired")
                  : t("projects.field.nameTooLong"),
            }
          : {}),
        ...(failed.has("description") ? { description: t("projects.new.descriptionTooLong") } : {}),
      });
      return;
    }
    setErrors({});
    setPending(true);
    try {
      const project = await callApi(createProjectContract, { body: parsed.data });
      setOpen(false);
      router.push(`/projects/${project.key}`);
    } catch (failure) {
      const sentence = problemSentence(failure, t, { fallback: "projects.new.failed" });
      // A key already taken is said at the key field; the rest under the form.
      if (failure instanceof ApiFailure && failure.code === "project_key_taken") {
        setErrors({ key: sentence });
      } else {
        setFormError(sentence);
      }
    } finally {
      setPending(false);
    }
  }

  function field(name: Field) {
    const error = errors[name];
    return {
      id: `${id}-${name}`,
      "aria-invalid": error === undefined ? undefined : true,
      "aria-describedby": error === undefined ? undefined : `${id}-${name}-error`,
    } as const;
  }

  function errorOf(name: Field) {
    const error = errors[name];
    return error === undefined ? null : (
      <p id={`${id}-${name}-error`} className="text-sm text-destructive">
        {error}
      </p>
    );
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) {
          setKey("");
          setName("");
          setDescription("");
          setErrors({});
          setFormError(null);
        }
      }}
    >
      <DialogTrigger asChild>
        <Button>{t("projects.new.open")}</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("projects.new.open")}</DialogTitle>
          <DialogDescription>
            {/* The names the three columns are stored under, in every language (WS-186). */}
            {t("projects.new.startsWith", {
              todo: "To do",
              inProgress: "In progress",
              done: "Done",
            })}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={(event) => void submit(event)} className="grid gap-4" noValidate>
          <div className="grid gap-1.5">
            <div className="flex items-center gap-1">
              <label htmlFor={`${id}-key`} className="text-sm font-medium">
                {t("projects.new.key")}
              </label>
              <FieldHelp field="projectKey" />
            </div>
            <Input
              {...field("key")}
              value={key}
              onChange={(event) => {
                setKey(event.target.value.toUpperCase());
              }}
              autoComplete="off"
              className="uppercase"
            />
            <p className="text-xs text-muted-foreground">{t("projects.new.keyHint")}</p>
            {errorOf("key")}
          </div>
          <div className="grid gap-1.5">
            <label htmlFor={`${id}-name`} className="text-sm font-medium">
              {t("projects.field.name")}
            </label>
            <Input
              {...field("name")}
              value={name}
              onChange={(event) => {
                setName(event.target.value);
              }}
              autoComplete="off"
            />
            {errorOf("name")}
          </div>
          <div className="grid gap-1.5">
            <label htmlFor={`${id}-description`} className="text-sm font-medium">
              {t("projects.field.description")}
            </label>
            <Textarea
              {...field("description")}
              value={description}
              onChange={(event) => {
                setDescription(event.target.value);
              }}
            />
            {errorOf("description")}
          </div>
          {formError !== null && (
            <p role="alert" className="text-sm text-destructive">
              {formError}
            </p>
          )}
          <DialogFooter>
            <Button type="submit" disabled={pending}>
              {t("projects.new.submit")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
