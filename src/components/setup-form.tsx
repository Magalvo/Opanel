"use client";

import { useRouter } from "next/navigation";
import { type SubmitEvent, useState } from "react";

import { FieldHelp } from "@/components/field-help/field-help";
import { useInterfaceLanguage } from "@/components/interface-language";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ApiFailure, callApi } from "@/lib/api-client";
import type { MessageKey } from "@/lib/i18n";
import { problemSentence } from "@/lib/i18n/problem-sentence";
import { setupContract } from "@/lib/schemas/auth";

type Field = "setupToken" | "name" | "email" | "password" | "confirmation";
type FieldErrors = Partial<Record<Field, string>>;

const FIELDS: readonly {
  name: Field;
  label: MessageKey;
  type: string;
  autoComplete: string;
}[] = [
  { name: "setupToken", label: "signedOut.setup.token", type: "password", autoComplete: "off" },
  { name: "name", label: "signedOut.setup.name", type: "text", autoComplete: "name" },
  { name: "email", label: "signedOut.email", type: "email", autoComplete: "email" },
  {
    name: "password",
    label: "signedOut.password",
    type: "password",
    autoComplete: "new-password",
  },
  {
    name: "confirmation",
    label: "signedOut.confirmPassword",
    type: "password",
    autoComplete: "new-password",
  },
];

/**
 * The page's sentence for a field the server refused (WT-22 decision 7): never the wire's
 * English `message`.
 */
const FIELD_ERRORS: Readonly<Record<Exclude<Field, "confirmation">, MessageKey>> = {
  setupToken: "signedOut.setup.tokenWrong",
  name: "signedOut.setup.nameInvalid",
  email: "signedOut.setup.emailInvalid",
  password: "signedOut.passwordInvalid",
};

function isField(path: string): path is keyof typeof FIELD_ERRORS {
  return Object.hasOwn(FIELD_ERRORS, path);
}

/**
 * First-run setup form (WS-016). Talks to the same public API as everyone else. Asks for
 * the setup token when the server has one configured (`tokenRequired`, WS-050).
 */
export function SetupForm({ tokenRequired }: { tokenRequired: boolean }) {
  const router = useRouter();
  const { t } = useInterfaceLanguage();
  const [values, setValues] = useState<Record<Field, string>>({
    setupToken: "",
    name: "",
    email: "",
    password: "",
    confirmation: "",
  });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    // Checked here and never sent: the confirmation is a typing aid, not data.
    if (values.password !== values.confirmation) {
      setErrors({ confirmation: t("signedOut.mismatch") });
      return;
    }
    setErrors({});
    setPending(true);

    try {
      const created = await callApi(setupContract, {
        body: {
          ...(tokenRequired ? { setupToken: values.setupToken } : {}),
          name: values.name,
          email: values.email,
          password: values.password,
        },
      });
      // The Admin exists either way; without a session, they sign in (WS-057).
      router.push(created.signedIn ? "/" : "/sign-in?notice=admin-created");
    } catch (failure) {
      if (!(failure instanceof ApiFailure)) {
        // A lost response may come after the Admin was created (WS-057).
        setFormError(t("signedOut.setup.unconfirmed"));
      } else if (failure.status === 404) {
        setFormError(t("signedOut.setup.alreadyDone"));
      } else if (failure.status === 429) {
        // Setup has no limiter: a 429 means the server is busy hashing (WS-056).
        setFormError(t("problems.server_busy"));
      } else if (failure.code === "invalid_setup_token") {
        // Said at the setup token field.
        setErrors({ setupToken: t("problems.invalid_setup_token") });
      } else if (failure.status === 400) {
        const next: FieldErrors = {};
        for (const error of failure.errors) {
          if (isField(error.path)) {
            next[error.path] = t(FIELD_ERRORS[error.path]);
          }
        }
        setErrors(next);
        if (Object.keys(next).length === 0) {
          setFormError(t("signedOut.check"));
        }
      } else if (failure.status >= 500) {
        setFormError(t("signedOut.setup.unconfirmed"));
      } else {
        setFormError(problemSentence(failure, t, { fallback: "signedOut.failed" }));
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={(event) => void onSubmit(event)} className="grid gap-4" noValidate>
      {FIELDS.filter((field) => tokenRequired || field.name !== "setupToken").map((field) => {
        const error = errors[field.name];
        return (
          <div key={field.name} className="grid gap-1.5">
            <div className="flex items-center gap-1">
              <label htmlFor={`setup-${field.name}`} className="text-sm font-medium">
                {t(field.label)}
              </label>
              {field.name === "password" && <FieldHelp field="password" />}
            </div>
            <Input
              id={`setup-${field.name}`}
              name={field.name}
              type={field.type}
              autoComplete={field.autoComplete}
              required
              value={values[field.name]}
              onChange={(event) => {
                setValues({ ...values, [field.name]: event.target.value });
              }}
              aria-invalid={error === undefined ? undefined : true}
              aria-describedby={error === undefined ? undefined : `setup-${field.name}-error`}
            />
            {error !== undefined && (
              <p id={`setup-${field.name}-error`} className="text-sm text-destructive">
                {error}
              </p>
            )}
          </div>
        );
      })}
      {formError !== null && (
        <p role="alert" className="text-sm text-destructive">
          {formError}
        </p>
      )}
      <Button type="submit" disabled={pending}>
        {pending ? t("signedOut.setup.pending") : t("signedOut.setup.submit")}
      </Button>
    </form>
  );
}
