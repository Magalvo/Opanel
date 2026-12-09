"use client";

import { useInterfaceLanguage } from "@/components/interface-language";
import { Button } from "@/components/ui/button";

/**
 * A page that failed (WS-202 section 5), in the interface language. Next requires a client
 * component here. It shows no detail of the error, and "Try again" fetches and renders the
 * failed segment again (`retry`, which Next 16.4 recommends over `reset`). The root layout
 * failing is `global-error`, out of scope.
 */
export default function ErrorPage({
  retry,
}: Readonly<{ error: unknown; reset: () => void; retry: () => void }>) {
  const { t } = useInterfaceLanguage();
  return (
    <main className="mx-auto flex min-h-svh w-full max-w-sm flex-col justify-center gap-6 p-6">
      <h1 className="text-xl font-semibold">{t("shell.error.title")}</h1>
      <Button
        className="self-start"
        onClick={() => {
          retry();
        }}
      >
        {t("shell.error.retry")}
      </Button>
    </main>
  );
}
