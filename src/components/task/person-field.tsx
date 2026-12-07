"use client";

import { useEffect, useId, useRef, useState } from "react";

import { useInterfaceLanguage } from "@/components/interface-language";
import { searchPeople } from "@/components/teams/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { T } from "@/lib/i18n";
import type { Person } from "@/lib/schemas/people";

/** How long typing must pause before the people directory is asked (as WS-035). */
const SEARCH_DELAY_MS = 250;

/** A person's stored name, marked when the account is inactive. */
export function personLabel(t: T, person: Person): string {
  return person.active ? person.name : t("taskPage.person.inactive", { name: person.name });
}

/**
 * The task's person (WT-03 decisions 8 and 17): the current one, "No one", and a search of
 * the people directory that offers active people only, as plain buttons.
 */
export function PersonField({
  value,
  onChange,
  disabled,
}: Readonly<{
  value: Person | null;
  onChange: (person: Person | null) => void;
  disabled: boolean;
}>) {
  const id = useId();
  const { t } = useInterfaceLanguage();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Person[] | null>(null);
  // The catalog key of the failure, so it follows a switch of language.
  const [error, setError] = useState<"taskPage.failed.searchPeople" | null>(null);
  // Only the answer to the latest search is shown.
  const latest = useRef(0);

  useEffect(() => {
    const q = query.trim();
    const search = ++latest.current;
    if (q === "") return;
    const timer = setTimeout(() => {
      searchPeople(q).then(
        (page) => {
          if (search !== latest.current) return;
          setResults(page.items);
          setError(null);
        },
        () => {
          if (search === latest.current) setError("taskPage.failed.searchPeople");
        },
      );
    }, SEARCH_DELAY_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [query]);

  const offered =
    query.trim() === ""
      ? []
      : (results ?? []).filter((person) => person.active && person.id !== value?.id);

  return (
    <fieldset className="grid min-w-0 gap-1.5" disabled={disabled}>
      <legend className="text-sm font-medium">{t("taskPage.field.person")}</legend>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span>{value === null ? t("taskPage.value.noOne") : personLabel(t, value)}</span>
        {value !== null && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              onChange(null);
            }}
          >
            {t("taskPage.value.noOne")}
          </Button>
        )}
      </div>
      <label htmlFor={`${id}-search`} className="text-sm text-muted-foreground">
        {t("taskPage.person.find")}
      </label>
      <Input
        id={`${id}-search`}
        type="search"
        value={query}
        autoComplete="off"
        onChange={(event) => {
          setQuery(event.target.value);
        }}
      />
      {error !== null && <p className="text-sm text-destructive">{t(error)}</p>}
      {offered.length > 0 && (
        <ul className="flex flex-wrap gap-1">
          {offered.map((person) => (
            <li key={person.id}>
              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-label={t("taskPage.person.choose", { name: person.name })}
                onClick={() => {
                  onChange(person);
                  setQuery("");
                  setResults(null);
                }}
              >
                {person.name}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </fieldset>
  );
}
