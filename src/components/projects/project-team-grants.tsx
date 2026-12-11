"use client";

import { useEffect, useId, useState } from "react";

import { useInterfaceLanguage } from "@/components/interface-language";
import { Button } from "@/components/ui/button";
import { callApi, everyPage } from "@/lib/api-client";
import { problemSentence } from "@/lib/i18n/problem-sentence";
import {
  grantProjectTeamAccessContract,
  listProjectTeamGrantsContract,
  revokeProjectTeamAccessContract,
} from "@/lib/schemas/project-access";
import type { TeamRef } from "@/lib/schemas/tasks";
import { listTeamsContract } from "@/lib/schemas/teams";

export function ProjectTeamGrants({
  projectId,
  announce,
}: Readonly<{ projectId: string; announce: (message: string) => void }>) {
  const { t } = useInterfaceLanguage();
  const pickerId = useId();
  const [data, setData] = useState<{ teams: TeamRef[]; grants: TeamRef[] } | null>();
  const [selected, setSelected] = useState("");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void Promise.all([
      everyPage(listTeamsContract),
      everyPage(listProjectTeamGrantsContract, { params: { projectId } }),
    ]).then(
      ([teams, grants]) => {
        if (!cancelled) setData({ teams, grants });
      },
      () => {
        if (!cancelled) setData(null);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [projectId]);

  async function change(teamId: string, operation: "grant" | "revoke") {
    setPending(true);
    try {
      const contract =
        operation === "grant" ? grantProjectTeamAccessContract : revokeProjectTeamAccessContract;
      await callApi(contract, { params: { projectId, teamId } });
      const grants = await everyPage(listProjectTeamGrantsContract, { params: { projectId } });
      setData((current) => current && { ...current, grants });
      setSelected("");
      announce(t(operation === "grant" ? "projects.access.granted" : "projects.access.revoked"));
    } catch (failure) {
      announce(problemSentence(failure, t, { fallback: "projects.access.changeFailed" }));
    } finally {
      setPending(false);
    }
  }

  const grantedIds = new Set(data?.grants.map(({ id }) => id));
  const available = data?.teams.filter(({ id }) => !grantedIds.has(id)) ?? [];

  return (
    <div className="grid gap-3 border-t pt-3">
      <h3 className="text-sm font-semibold">{t("projects.access.teamGrants")}</h3>
      {data === undefined && (
        <p className="text-sm text-muted-foreground">{t("projects.access.teamsLoading")}</p>
      )}
      {data === null && (
        <p role="alert" className="text-sm text-destructive">
          {t("projects.access.teamsLoadFailed")}
        </p>
      )}
      {data && (
        <>
          {available.length > 0 && (
            <div className="grid gap-1.5">
              <label htmlFor={pickerId} className="text-sm font-medium">
                {t("projects.access.teamPicker")}
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  id={pickerId}
                  className="h-9 max-w-full min-w-0 rounded-md border border-input bg-background px-2 text-sm focus-visible:ring-2 focus-visible:ring-ring"
                  disabled={pending}
                  value={selected}
                  onChange={(event) => {
                    setSelected(event.target.value);
                  }}
                >
                  <option value="">{t("projects.access.chooseTeam")}</option>
                  {available.map((team) => (
                    <option key={team.id} value={team.id}>
                      {team.name}
                    </option>
                  ))}
                </select>
                <Button
                  type="button"
                  variant="outline"
                  disabled={pending || selected === ""}
                  onClick={() => void change(selected, "grant")}
                >
                  {t("projects.access.grantTeam")}
                </Button>
              </div>
            </div>
          )}
          {data.grants.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("projects.access.noTeamGrants")}</p>
          ) : (
            <ul className="grid gap-1">
              {data.grants.map((team) => (
                <li key={team.id} className="flex items-center justify-between gap-2 text-sm">
                  <span className="min-w-0 break-words">{team.name}</span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={pending}
                    aria-label={t("projects.access.revokeTeam", { name: team.name })}
                    onClick={() => void change(team.id, "revoke")}
                  >
                    {t("projects.access.remove")}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
