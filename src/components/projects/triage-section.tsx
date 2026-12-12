"use client";

import { useEffect, useId, useRef, useState } from "react";

import { FieldHelp } from "@/components/field-help/field-help";
import type { HelpField } from "@/components/field-help/texts";
import { useInterfaceLanguage } from "@/components/interface-language";
import { isNewer } from "@/components/live-sync/version";
import { Button } from "@/components/ui/button";
import { ApiFailure, callApi, conflictCurrent, everyPage } from "@/lib/api-client";
import type { MessageKey } from "@/lib/i18n";
import { problemSentence } from "@/lib/i18n/problem-sentence";
import { getProjectContract } from "@/lib/schemas/projects";
import { listTeamsContract, type TeamSummary } from "@/lib/schemas/teams";
import { getTriageContract, type TriageSettings, updateTriageContract } from "@/lib/schemas/triage";

import { useProjectEventListener } from "./project-events";
import { useProject } from "./project-frame";
import { type SaveResult, useSettingsPart } from "./settings-form";

const SELECT =
  "h-8 w-full min-w-0 rounded-lg border border-input bg-transparent px-2 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50 md:text-sm dark:bg-input/30";

/** The four choices, each a team id or "" for no team. */
type Draft = Readonly<{ triageTeamId: string; frontend: string; api: string; backend: string }>;

/** Each choice: its field, its label in the catalog and its help (WS-151). */
const FIELDS: readonly (readonly [keyof Draft, MessageKey, HelpField])[] = [
  ["triageTeamId", "projects.settings.triage.triageTeam", "triageTeam"],
  ["frontend", "projects.settings.triage.frontend", "frontendTeam"],
  ["api", "projects.settings.triage.api", "apiTeam"],
  ["backend", "projects.settings.triage.backend", "backendTeam"],
];

function draftOf(settings: TriageSettings): Draft {
  return {
    triageTeamId: settings.triageTeamId ?? "",
    frontend: settings.rules.frontend ?? "",
    api: settings.rules.api ?? "",
    backend: settings.rules.backend ?? "",
  };
}

function sameDraft(a: Draft, b: Draft): boolean {
  return FIELDS.every(([field]) => a[field] === b[field]);
}

function teamOrNull(value: string): string | null {
  return value === "" ? null : value;
}

/**
 * The project's triage team and the team of each layer (WS-092): read from and saved to
 * `/api/v1/projects/{key}/triage`, which shares the project's version (WS-087).
 */
/** The project's triage settings and every team, which the settings choose from. */
function readTriageAndTeams(projectKey: string) {
  return Promise.all([
    callApi(getTriageContract, { params: { projectId: projectKey } }),
    everyPage(listTeamsContract),
  ]);
}

export function TriageSection({
  announce,
  readOnly,
}: Readonly<{ announce: (message: string) => void; readOnly: boolean }>) {
  const id = useId();
  const { t } = useInterfaceLanguage();
  const { project, setProject } = useProject();
  const projectKey = project.key;
  const [teams, setTeams] = useState<TeamSummary[] | null>(null);
  // The settings last shown, the choices on screen, and the version saves are based on.
  const [shown, setShown] = useState<Draft | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [version, setVersion] = useState(0);
  const [failedToLoad, setFailedToLoad] = useState(false);
  const [stale, setStale] = useState(false);
  const dirty = shown !== null && draft !== null && !sameDraft(shown, draft);

  // The version the form holds, whether it has unsaved choices and whether its own save is
  // running, written when the form takes a version rather than after the next render: the
  // save's own event may arrive before that render (WS-235). A version heard while the save
  // runs is held, and checked against the version the save produced when it answers. `stale`
  // mirrors the state of that name, so a change is said once even from an older closure.
  const live = useRef({ version: 0, dirty: false, stale: false, saving: false, heard: 0 });
  useEffect(() => {
    live.current.version = Math.max(live.current.version, version);
    live.current.dirty = dirty;
  });

  function show(settings: TriageSettings) {
    live.current.version = settings.version;
    live.current.dirty = false;
    live.current.stale = false;
    const loaded = draftOf(settings);
    setShown(loaded);
    setDraft(loaded);
    setVersion(settings.version);
    setStale(false);
  }

  useEffect(() => {
    let cancelled = false;
    readTriageAndTeams(projectKey).then(
      ([settings, loadedTeams]) => {
        if (cancelled) return;
        const loaded = draftOf(settings);
        setTeams(loadedTeams);
        setShown(loaded);
        setDraft(loaded);
        setVersion(settings.version);
      },
      () => {
        if (!cancelled) setFailedToLoad(true);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [projectKey]);

  async function load() {
    try {
      const [settings, loadedTeams] = await readTriageAndTeams(projectKey);
      setTeams(loadedTeams);
      show(settings);
      setFailedToLoad(false);
    } catch {
      setFailedToLoad(true);
    }
  }

  async function readTeams() {
    try {
      setTeams(await everyPage(listTeamsContract));
    } catch {
      // The list shown stays; the next reconnect or save reads it again.
    }
  }

  /** Shows the current settings unless there are unsaved choices, which are kept. */
  async function readSettings(keepUnsaved: boolean) {
    try {
      const settings = await callApi(getTriageContract, { params: { projectId: projectKey } });
      if (!keepUnsaved) show(settings);
    } catch {
      // The project's next change or a reconnect reads them again.
    }
  }

  // Live (WS-092 section 4): a newer project version means the settings may have changed.
  // With nothing unsaved they are read again; with unsaved choices those and the version
  // are kept, so the next save gets the conflict and shows the current settings. A project
  // version heard of is someone else's change only if newer than the form's (WS-235).
  function changedTo(heard: number) {
    if (!isNewer(live.current.version, heard)) return;
    if (!live.current.dirty) {
      void readSettings(false);
    } else if (!live.current.stale) {
      live.current.stale = true;
      setStale(true);
      announce(t("projects.settings.triage.changedWhileEditing"));
    }
  }

  /** Marks the form's own save running or answered; a version heard meanwhile is checked then. */
  function setOwnSave(running: boolean) {
    live.current.saving = running;
    if (running) return;
    const heard = live.current.heard;
    live.current.heard = 0;
    changedTo(heard);
  }

  useProjectEventListener({
    onEvent: (event) => {
      if (event.type !== "project.changed" || shown === null) return;
      if (live.current.saving) live.current.heard = Math.max(live.current.heard, event.version);
      else changedTo(event.version);
    },
    onReconnect: () => {
      if (shown === null) return;
      void readTeams();
      void readSettings(dirty);
    },
  });

  async function save(baseVersion: number, choices: Draft): Promise<SaveResult> {
    setOwnSave(true);
    try {
      const saved = await callApi(updateTriageContract, {
        params: { projectId: projectKey },
        body: {
          triageTeamId: teamOrNull(choices.triageTeamId),
          rules: {
            frontend: teamOrNull(choices.frontend),
            api: teamOrNull(choices.api),
            backend: teamOrNull(choices.backend),
          },
          version: baseVersion,
        },
      });
      show(saved);
      // The save bumped the project's version: bring the frame's project to it, so the
      // Details form saves on it without waiting for the event (WS-092 section 3).
      callApi(getProjectContract, { params: { projectId: projectKey } }).then(
        setProject,
        () => undefined,
      );
      return { ok: true, version: saved.version };
    } catch (failure) {
      const current = conflictCurrent(updateTriageContract, failure);
      if (current !== null) {
        show(current);
        return { ok: false, message: t("projects.settings.triage.conflict") };
      }
      if (failure instanceof ApiFailure && failure.status === 400 && failure.errors.length > 0) {
        void readTeams();
        return { ok: false, message: t("projects.settings.triage.teamGone") };
      }
      return {
        ok: false,
        message: problemSentence(failure, t, { fallback: "projects.settings.saveFailed" }),
      };
    } finally {
      setOwnSave(false);
    }
  }

  // Saved by the page's one Save (WS-199). Read-only for this person (or archived), or not
  // loaded yet, it registers nothing, so Save never sends it.
  useSettingsPart(
    readOnly || shown === null || draft === null
      ? null
      : {
          name: "triage",
          dirty,
          version,
          check: () => true,
          save: (baseVersion) => save(baseVersion, draft),
          discard() {
            setDraft(shown);
            // Kept through someone else's change: show theirs now that nothing is unsaved.
            if (stale) void readSettings(false);
          },
        },
  );

  return (
    <section aria-labelledby={`${id}-heading`} className="grid gap-4">
      <h2 id={`${id}-heading`} className="text-lg font-semibold">
        {t("projects.settings.triage.title")}
      </h2>
      <p className="text-sm text-muted-foreground">{t("projects.settings.triage.explain")}</p>

      {failedToLoad && (
        <div className="flex items-center gap-2">
          <p role="alert" className="text-sm text-destructive">
            {t("projects.settings.triage.loadFailed")}
          </p>
          <Button variant="outline" size="sm" onClick={() => void load()}>
            {t("projects.retry")}
          </Button>
        </div>
      )}
      {(teams === null || draft === null) && !failedToLoad && (
        <p className="text-sm text-muted-foreground">{t("projects.settings.triage.loading")}</p>
      )}

      {teams !== null && draft !== null && (
        <div className="grid gap-4 sm:grid-cols-2">
          {FIELDS.map(([field, labelKey, help]) => {
            const value = draft[field];
            const known = value === "" || teams.some((team) => team.id === value);
            return (
              <div key={field} className="grid gap-1.5">
                <div className="flex items-center gap-1">
                  <label htmlFor={`${id}-${field}`} className="text-sm font-medium">
                    {t(labelKey)}
                  </label>
                  <FieldHelp field={help} />
                </div>
                <select
                  id={`${id}-${field}`}
                  className={SELECT}
                  value={value}
                  disabled={readOnly}
                  onChange={(event) => {
                    setDraft({ ...draft, [field]: event.target.value });
                  }}
                >
                  <option value="">{t("projects.settings.triage.noTeam")}</option>
                  {teams.map((team) => (
                    <option key={team.id} value={team.id}>
                      {team.name}
                    </option>
                  ))}
                  {!known && (
                    <option value={value}>{t("projects.settings.triage.unknownTeam")}</option>
                  )}
                </select>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
