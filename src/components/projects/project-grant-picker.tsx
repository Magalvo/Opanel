"use client";

import { useEffect, useId, useState } from "react";
import { z } from "zod";

import { useInterfaceLanguage } from "@/components/interface-language";
import { searchPeople } from "@/components/teams/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Person } from "@/lib/schemas/people";

const accountId = z.uuid();

export function ProjectGrantPicker({
  disabled,
  excluded,
  onSelect,
}: Readonly<{
  disabled: boolean;
  excluded: ReadonlySet<string>;
  onSelect: (account: { id: string; name: string }) => void;
}>) {
  const { t } = useInterfaceLanguage();
  const id = useId();
  const [query, setQuery] = useState("");
  const [answer, setAnswer] = useState<{ query: string; people: Person[] | null } | null>(null);
  const search = query.trim();
  const exactId = accountId.safeParse(search).data?.toLowerCase();

  useEffect(() => {
    if (search === "" || exactId !== undefined) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      void searchPeople(search).then(
        ({ items }) => {
          if (!cancelled) setAnswer({ query: search, people: items });
        },
        () => {
          if (!cancelled) setAnswer({ query: search, people: null });
        },
      );
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [search, exactId]);

  function select(account: { id: string; name: string }) {
    onSelect(account);
    setQuery("");
    setAnswer(null);
  }

  const result = answer?.query === search ? answer : null;
  const people =
    result?.people?.filter((person) => person.active && !excluded.has(person.id)) ?? [];

  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {t("projects.access.find")}
      </label>
      <Input
        id={id}
        type="search"
        autoComplete="off"
        maxLength={100}
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
        }}
        disabled={disabled}
        aria-describedby={id + "-hint"}
      />
      <p id={id + "-hint"} className="text-xs text-muted-foreground">
        {t("projects.access.idHint")}
      </p>
      {exactId && !excluded.has(exactId) && (
        <Button
          type="button"
          variant="outline"
          disabled={disabled}
          onClick={() => {
            select({ id: exactId, name: exactId });
          }}
        >
          {t("projects.access.addId")}
        </Button>
      )}
      {result?.people === null && (
        <p role="alert" className="text-sm text-destructive">
          {t("projects.access.searchFailed")}
        </p>
      )}
      {result?.people && people.length === 0 && (
        <p className="text-sm text-muted-foreground">{t("projects.access.noResults")}</p>
      )}
      {people.length > 0 && (
        <ul className="grid max-h-36 gap-1 overflow-y-auto">
          {people.map((person) => (
            <li key={person.id}>
              <Button
                type="button"
                variant="ghost"
                aria-label={t("projects.access.grant", { name: person.name })}
                disabled={disabled}
                onClick={() => {
                  select(person);
                }}
              >
                {person.name}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
