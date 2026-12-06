"use client";

import { useRouter } from "next/navigation";
import { Fragment, type ReactNode, useId } from "react";

import { useInterfaceLanguage } from "@/components/interface-language";
import {
  INTERFACE_LANGUAGE_NAMES,
  INTERFACE_LANGUAGES,
  type InterfaceLanguage,
  type MessageKey,
  rememberSignedOutLanguage,
  type T,
} from "@/lib/i18n";

/** A paragraph under the heading: a sentence, with values shown as code in their places. */
export interface SignedOutLine {
  key: MessageKey;
  codes?: Readonly<Record<string, string>>;
}

/** The sentence with each code value set as `<code>` where it stands. */
function sentence(t: T, line: SignedOutLine): ReactNode {
  const codes = Object.values(line.codes ?? {});
  const text = t(line.key, line.codes);
  if (codes.length === 0) return text;
  const escaped = codes.map((code) => code.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  return text
    .split(new RegExp(`(${escaped.join("|")})`))
    .map((part, index) =>
      codes.includes(part) ? (
        <code key={index}>{part}</code>
      ) : (
        <Fragment key={index}>{part}</Fragment>
      ),
    );
}

/**
 * The language switch of a page with no session (WT-22 decision 5). The open page follows at
 * once; the choice is kept in a cookie the next request reads, and the refresh brings the
 * server's parts (the title) along. Nothing is sent to the API and nothing reaches an account.
 */
function SignedOutLanguageSwitch() {
  const router = useRouter();
  const { language, setLanguage, t } = useInterfaceLanguage();
  const labelId = useId();

  function choose(next: InterfaceLanguage) {
    if (next === language) return;
    setLanguage(next);
    rememberSignedOutLanguage(next);
    router.refresh();
  }

  return (
    <div className="flex flex-wrap items-center justify-end gap-x-4 gap-y-1 text-sm">
      <span id={labelId} className="text-muted-foreground">
        {t("signedOut.language.label")}
      </span>
      <div role="radiogroup" aria-labelledby={labelId} className="flex flex-wrap gap-4">
        {INTERFACE_LANGUAGES.map((option) => (
          <label key={option} className="flex items-center gap-2">
            <input
              type="radio"
              name="interfaceLanguage"
              value={option}
              lang={option}
              checked={language === option}
              onChange={() => {
                choose(option);
              }}
              className="size-4 accent-primary"
            />
            <span lang={option}>{INTERFACE_LANGUAGE_NAMES[option]}</span>
          </label>
        ))}
      </div>
    </div>
  );
}

/**
 * Sign-in, setup and the invitation page (WS-180): the language switch, the heading, the
 * sentences under it and a notice, all from the catalog in the page's language, then the
 * page's form.
 */
export function SignedOutPage({
  title,
  lines = [],
  notice,
  children,
}: Readonly<{
  title: MessageKey;
  lines?: readonly SignedOutLine[];
  notice?: MessageKey;
  children?: ReactNode;
}>) {
  const { t } = useInterfaceLanguage();
  return (
    <main className="mx-auto flex min-h-svh w-full max-w-sm flex-col justify-center gap-6 p-6">
      <SignedOutLanguageSwitch />
      <div className="grid gap-1">
        <h1 className="text-xl font-semibold">{t(title)}</h1>
        {lines.map((line) => (
          <p key={line.key} className="text-sm text-muted-foreground">
            {sentence(t, line)}
          </p>
        ))}
        {notice !== undefined && (
          <p role="status" className="text-sm text-muted-foreground">
            {t(notice)}
          </p>
        )}
      </div>
      {children}
    </main>
  );
}
