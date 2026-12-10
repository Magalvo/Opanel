"use client";

import { useEffect, useId, useRef, useState } from "react";

import { useInterfaceLanguage } from "@/components/interface-language";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { callApi } from "@/lib/api-client";
import type { MessageKey } from "@/lib/i18n";
import { problemSentenceKey } from "@/lib/i18n/problem-sentence";
import type { Person } from "@/lib/schemas/people";
import { addTeamMemberContract, type Team } from "@/lib/schemas/teams";

import { searchPeople } from "./api";

/** How long typing must pause before the people directory is asked. */
const SEARCH_DELAY_MS = 250;

/**
 * "Add member": a search of the people directory that offers active people who are not
 * members yet, as plain buttons (WS-035).
 */
export function AddMemberDialog({
  team,
  onAdded,
}: Readonly<{ team: Team; onAdded: (team: Team, person: Person) => void }>) {
  const { t } = useInterfaceLanguage();
  const fieldId = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Person[] | null>(null);
  const [error, setError] = useState<{ key: MessageKey; name?: string } | null>(null);
  const [pending, setPending] = useState(false);
  // Only the answer to the latest search is shown.
  const latest = useRef(0);

  useEffect(() => {
    const q = query.trim();
    const search = ++latest.current;
    if (q === "") return;
    const timer = setTimeout(() => {
      searchPeople(q).then(
        (page) => {
          if (search === latest.current) setResults(page.items);
        },
        () => {
          if (search === latest.current) setError({ key: "teams.add.searchFailed" });
        },
      );
    }, SEARCH_DELAY_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [query]);

  // An empty search field shows nothing, whatever an earlier search found.
  const shown = query.trim() === "" ? null : results;
  const memberIds = new Set(team.members.map((member) => member.id));
  const offered = (shown ?? []).filter((person) => person.active && !memberIds.has(person.id));

  async function add(person: Person) {
    setError(null);
    setPending(true);
    try {
      const updated = await callApi(addTeamMemberContract, {
        params: { teamId: team.id },
        body: { accountId: person.id },
      });
      setOpen(false);
      onAdded(updated, person);
    } catch (failure) {
      setError({
        key: problemSentenceKey(failure, {
          fallback: "teams.add.failed",
          overrides: { account_inactive: "teams.add.inactive" },
        }),
        name: person.name,
      });
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) {
          setQuery("");
          setResults(null);
          setError(null);
        }
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline">{t("teams.add.open")}</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("teams.add.title")}</DialogTitle>
          <DialogDescription>{t("teams.add.description")}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-1.5">
          <label htmlFor={fieldId} className="text-sm font-medium">
            {t("teams.add.search")}
          </label>
          <Input
            id={fieldId}
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
            }}
            autoComplete="off"
          />
        </div>
        {error !== null && (
          <p role="alert" className="text-sm text-destructive">
            {t(error.key, error.name === undefined ? undefined : { name: error.name })}
          </p>
        )}
        {shown !== null && offered.length === 0 && (
          <p className="text-sm text-muted-foreground">
            {t("teams.add.nobody", { query: query.trim() })}
          </p>
        )}
        {offered.length > 0 && (
          <ul aria-label={t("teams.add.list")} className="grid max-h-64 gap-1 overflow-y-auto">
            {offered.map((person) => (
              <li key={person.id}>
                <Button
                  variant="ghost"
                  className="w-full justify-start"
                  disabled={pending}
                  aria-label={t("teams.add.person", { name: person.name })}
                  onClick={() => void add(person)}
                >
                  <span className="truncate">{person.name}</span>
                </Button>
              </li>
            ))}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  );
}
