import type { Metadata } from "next";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { getTranslator } from "@/server/auth/interface-language";

/** The title in the request's interface language (WS-202). */
export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTranslator();
  return { title: t("shell.notFound.title") };
}

/**
 * A wrong address, or a `notFound()` inside the app (WS-202 section 5), in the reader's
 * interface language: the signed-in person's, or the browser's when signed out. A server
 * component, since Next sends the root not-found with every page.
 */
export default async function NotFound() {
  const { t } = await getTranslator();
  return (
    <main className="mx-auto flex min-h-svh w-full max-w-sm flex-col justify-center gap-6 p-6">
      {/* A `notFound()` inside the app keeps its segment's metadata, not this file's: the
          title is also set here, which React places in the head. */}
      <title>{t("shell.notFound.title")}</title>
      <div className="grid gap-1">
        <h1 className="text-xl font-semibold">{t("shell.notFound.title")}</h1>
        <p className="text-sm text-muted-foreground">{t("shell.notFound.text")}</p>
      </div>
      <Button asChild className="self-start">
        <Link href="/">{t("shell.notFound.home")}</Link>
      </Button>
    </main>
  );
}
