"use client";

import { useRef, useState } from "react";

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
import { formatTimestamp, type MessageKey } from "@/lib/i18n";
import type { AccountLink } from "@/lib/schemas/accounts";

export interface ShownLink {
  kind: "invitation" | "reset";
  link: AccountLink;
}

const TITLE: Record<ShownLink["kind"], MessageKey> = {
  invitation: "people.link.invitation",
  reset: "people.link.reset",
};

/**
 * Shows a one-time link exactly once (WS-020). It lives only in the state of whoever opened
 * this dialog and is gone when the dialog closes: the server keeps only its hash.
 */
export function LinkDialog({
  shown,
  onClose,
}: Readonly<{ shown: ShownLink | null; onClose: () => void }>) {
  const { language, t } = useInterfaceLanguage();
  const [copyMessage, setCopyMessage] = useState<MessageKey | null>(null);
  const field = useRef<HTMLInputElement>(null);

  async function copy() {
    if (!shown) return;
    try {
      await navigator.clipboard.writeText(shown.link.url);
      setCopyMessage("people.link.copied");
    } catch {
      field.current?.select();
      setCopyMessage("people.link.copyFailed");
    }
  }

  return (
    <Dialog
      open={shown !== null}
      onOpenChange={(open) => {
        if (!open) {
          setCopyMessage(null);
          onClose();
        }
      }}
    >
      {shown !== null && (
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t(TITLE[shown.kind])}</DialogTitle>
            <DialogDescription>{t("people.link.description")}</DialogDescription>
          </DialogHeader>
          <div className="grid gap-1.5">
            <label htmlFor="link-field" className="text-sm font-medium">
              {t("people.link.label")}
            </label>
            <Input
              id="link-field"
              ref={field}
              readOnly
              value={shown.link.url}
              onFocus={(e) => {
                e.target.select();
              }}
            />
            <p className="text-xs font-medium">{t("people.link.once")}</p>
            <p className="text-xs text-muted-foreground">
              {t("people.link.expires", { when: formatTimestamp(language, shown.link.expiresAt) })}
            </p>
            <p role="status" className="min-h-4 text-xs text-muted-foreground">
              {copyMessage === null ? null : t(copyMessage)}
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => void copy()}>
              {t("people.link.copy")}
            </Button>
            <Button onClick={onClose}>{t("people.link.done")}</Button>
          </DialogFooter>
        </DialogContent>
      )}
    </Dialog>
  );
}
