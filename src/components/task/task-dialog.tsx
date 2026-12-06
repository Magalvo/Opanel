"use client";

import { useRouter } from "next/navigation";
import type { ReactNode } from "react";

import { useInterfaceLanguage } from "@/components/interface-language";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

/**
 * The dialog a task opens in over the board (WS-038). Closing it goes back, so Back and
 * Forward close and reopen it. Wide enough for the task's two columns (WS-156).
 */
export function TaskDialog({
  taskKey,
  children,
}: Readonly<{ taskKey: string; children: ReactNode }>) {
  const router = useRouter();
  const { t } = useInterfaceLanguage();
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) router.back();
      }}
    >
      <DialogContent
        aria-describedby={undefined}
        className="max-h-[90vh] overflow-y-auto sm:max-w-5xl"
      >
        <DialogTitle className="sr-only">{t("taskPage.dialogTitle", { key: taskKey })}</DialogTitle>
        {children}
      </DialogContent>
    </Dialog>
  );
}
