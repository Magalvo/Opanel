"use client";

import { useRef, useState } from "react";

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
import { ApiFailure, callApi } from "@/lib/api-client";
import type { MessageKey } from "@/lib/i18n";
import { createApiTokenContract } from "@/lib/schemas/agents";

import { EXPIRY_KEY, EXPIRY_OPTIONS, tokenFailureKey } from "./labels";

type Expiry = (typeof EXPIRY_OPTIONS)[number]["value"];

/**
 * "Create token" and its dialog (WS-077 section 6). The token is shown once, here: it lives
 * only in this component's state and is gone when the dialog closes. The server keeps only
 * its hash (doc 0001 section 4).
 */
export function TokenDialog({
  agentId,
  disabled,
  onCreated,
}: Readonly<{ agentId: string; disabled: boolean; onCreated: () => void }>) {
  const { t } = useInterfaceLanguage();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [expiry, setExpiry] = useState<Expiry>("90");
  const [shown, setShown] = useState<string | null>(null);
  const [nameError, setNameError] = useState<MessageKey | null>(null);
  const [formError, setFormError] = useState<MessageKey | null>(null);
  const [copyMessage, setCopyMessage] = useState<MessageKey | null>(null);
  const [pending, setPending] = useState(false);
  const field = useRef<HTMLInputElement>(null);

  function openChanged(next: boolean) {
    setOpen(next);
    // Whatever was shown is forgotten as soon as the dialog closes.
    setName("");
    setExpiry("90");
    setShown(null);
    setNameError(null);
    setFormError(null);
    setCopyMessage(null);
  }

  async function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    if (name.trim() === "") {
      setNameError("agents.token.nameRequired");
      return;
    }
    setNameError(null);
    setPending(true);
    try {
      const created = await callApi(createApiTokenContract, {
        params: { agentId },
        body: {
          name: name.trim(),
          expiresInDays: expiry === "never" ? null : (Number(expiry) as 30 | 90 | 365),
        },
      });
      setShown(created.token);
      onCreated();
    } catch (error) {
      const code = error instanceof ApiFailure ? error.code : null;
      setFormError(tokenFailureKey(code));
    } finally {
      setPending(false);
    }
  }

  async function copy() {
    if (shown === null) return;
    try {
      await navigator.clipboard.writeText(shown);
      setCopyMessage("agents.token.copied");
    } catch {
      field.current?.select();
      setCopyMessage("agents.token.copyFailed");
    }
  }

  return (
    <Dialog open={open} onOpenChange={openChanged}>
      <DialogTrigger asChild>
        <Button disabled={disabled}>{t("agents.token.open")}</Button>
      </DialogTrigger>
      <DialogContent>
        {shown === null ? (
          <>
            <DialogHeader>
              <DialogTitle>{t("agents.token.title")}</DialogTitle>
              <DialogDescription>
                {t("agents.token.descriptionBefore")} <code>Authorization: Bearer …</code>{" "}
                {t("agents.token.descriptionAfter")}
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={(event) => void submit(event)} className="grid gap-4" noValidate>
              <div className="grid gap-1.5">
                <div className="flex items-center gap-1">
                  <label htmlFor="token-name" className="text-sm font-medium">
                    {t("agents.token.name")}
                  </label>
                  <FieldHelp field="tokenName" />
                </div>
                <Input
                  id="token-name"
                  value={name}
                  maxLength={80}
                  placeholder={t("agents.token.placeholder")}
                  onChange={(event) => {
                    setName(event.target.value);
                  }}
                  aria-invalid={nameError === null ? undefined : true}
                  autoComplete="off"
                />
                {nameError !== null && <p className="text-sm text-destructive">{t(nameError)}</p>}
              </div>
              {/* Named by the label's text alone, not the help button's (WS-151). */}
              <fieldset className="grid gap-2" aria-labelledby="token-expiry-legend">
                <legend className="mb-1 flex items-center gap-1 text-sm font-medium">
                  <span id="token-expiry-legend">{t("agents.token.expiresAfter")}</span>
                  <FieldHelp field="tokenExpiry" />
                </legend>
                {EXPIRY_OPTIONS.map((option) => (
                  <div key={option.value} className="flex items-center gap-2">
                    <input
                      type="radio"
                      id={`token-expiry-${option.value}`}
                      name="token-expiry"
                      checked={expiry === option.value}
                      onChange={() => {
                        setExpiry(option.value);
                      }}
                    />
                    <label htmlFor={`token-expiry-${option.value}`} className="text-sm">
                      {t(EXPIRY_KEY[option.value])}
                    </label>
                  </div>
                ))}
                {expiry === "never" && (
                  <p className="text-sm text-muted-foreground">{t("agents.token.neverHint")}</p>
                )}
              </fieldset>
              {formError !== null && (
                <p role="alert" className="text-sm text-destructive">
                  {t(formError)}
                </p>
              )}
              <DialogFooter>
                <Button type="submit" disabled={pending}>
                  {pending ? t("agents.creating") : t("agents.token.submit")}
                </Button>
              </DialogFooter>
            </form>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>{t("agents.token.shownTitle")}</DialogTitle>
              <DialogDescription>{t("agents.token.shownDescription")}</DialogDescription>
            </DialogHeader>
            <div className="grid gap-2">
              <label htmlFor="token-value" className="text-sm font-medium">
                {t("agents.token.value")}
              </label>
              <div className="flex gap-2">
                <Input
                  id="token-value"
                  ref={field}
                  readOnly
                  value={shown}
                  className="font-mono text-xs"
                  onFocus={(event) => {
                    event.target.select();
                  }}
                />
                <Button type="button" variant="outline" onClick={() => void copy()}>
                  {t("agents.copy")}
                </Button>
              </div>
              <p role="status" className="min-h-5 text-sm text-muted-foreground">
                {copyMessage === null ? null : t(copyMessage)}
              </p>
            </div>
            <DialogFooter>
              <Button
                type="button"
                onClick={() => {
                  openChanged(false);
                }}
              >
                {t("agents.done")}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
