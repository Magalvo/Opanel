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
import {
  createProjectContract,
  createProjectRequestSchema,
  projectVisibilitySchema,
} from "@/lib/schemas/projects";

import { ProjectGrantPicker } from "./project-grant-picker";

type Field = "key" | "name" | "description" | "visibility";

/** "New project" and its dialog (WS-036). On success the browser goes to the project. */
export function NewProjectDialog() {
  const router = useRouter();
  const id = useId();
  const { t } = useInterfaceLanguage();
  const [open, setOpen] = useState(false);
  const [key, setKey] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [visibility, setVisibility] = useState("");
  const [audience, setAudience] = useState<{ id: string; name: string }[]>([]);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    const chosen = projectVisibilitySchema.safeParse(visibility);
    const parsed = createProjectRequestSchema.safeParse({
      key,
      name,
      ...(description === "" ? {} : { description }),
      visibility: chosen.data,
      ...(chosen.data === "restricted" && audience.length > 0
        ? { directGrantAccountIds: audience.map((account) => account.id) }
        : {}),
    });
    if (!parsed.success || !chosen.success) {
      const failed = new Set(
        parsed.success ? [] : parsed.error.issues.map((issue) => issue.path[0]),
      );
      setErrors({
        ...(!chosen.success ? { visibility: t("projects.new.visibilityRequired") } : {}),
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
          setVisibility("");
          setAudience([]);
          setErrors({});
          setFormError(null);
        }
      }}
    >
      <DialogTrigger asChild>
        <Button>{t("projects.new.open")}</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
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
          <div className="grid gap-1.5">
            <label htmlFor={id + "-visibility"} className="text-sm font-medium">
              {t("projects.access.visibility")}
            </label>
            <select
              {...field("visibility")}
              value={visibility}
              onChange={(event) => {
                setVisibility(event.target.value);
              }}
              className="h-8 w-full rounded-lg border border-input bg-background px-2.5 text-sm focus-visible:outline-ring"
              required
            >
              <option value="">{t("projects.new.visibilityPlaceholder")}</option>
              <option value="organization">{t("projects.access.organization")}</option>
              <option value="restricted">{t("projects.access.restricted")}</option>
            </select>
            {errorOf("visibility")}
          </div>
          {visibility === "restricted" && (
            <fieldset className="grid gap-2">
              <legend className="mb-1.5 text-sm font-medium">{t("projects.access.initial")}</legend>
              <ProjectGrantPicker
                disabled={pending || audience.length >= 100}
                excluded={new Set(audience.map((account) => account.id))}
                onSelect={(account) => {
                  setAudience((held) => [...held, account]);
                }}
              />
              {audience.length > 0 && (
                <ul className="grid max-h-36 gap-1 overflow-y-auto">
                  {audience.map((account) => (
                    <li
                      key={account.id}
                      className="flex items-center justify-between gap-2 text-sm"
                    >
                      <span className="min-w-0 truncate">{account.name}</span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={pending}
                        aria-label={t("projects.access.revoke", { name: account.name })}
                        onClick={() => {
                          setAudience((held) => held.filter((item) => item.id !== account.id));
                        }}
                      >
                        {t("projects.access.remove")}
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </fieldset>
          )}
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
