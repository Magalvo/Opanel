"use client";

import { useEffect, useId, useState } from "react";

import { useInterfaceLanguage } from "@/components/interface-language";
import { Button } from "@/components/ui/button";
import { callApi } from "@/lib/api-client";
import { problemSentence } from "@/lib/i18n/problem-sentence";
import {
  getProjectAccessContract,
  grantProjectAccessContract,
  type ProjectAccess,
  revokeProjectAccessContract,
} from "@/lib/schemas/project-access";

import { useProject } from "./project-frame";
import { ProjectGrantPicker } from "./project-grant-picker";
import { ProjectTeamGrants } from "./project-team-grants";

export function ProjectAccessSection({
  announce,
}: Readonly<{ announce: (message: string) => void }>) {
  const { project } = useProject();
  const { t } = useInterfaceLanguage();
  const id = useId();
  const [access, setAccess] = useState<ProjectAccess | null>(null);
  const [failed, setFailed] = useState(false);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void callApi(getProjectAccessContract, { params: { projectId: project.key } }).then(
      (loaded) => {
        if (!cancelled) setAccess(loaded);
      },
      () => {
        if (!cancelled) setFailed(true);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [project.key]);

  async function change(accountId: string, operation: "grant" | "revoke") {
    setPending(true);
    try {
      const projectId = project.key;
      const contract =
        operation === "grant" ? grantProjectAccessContract : revokeProjectAccessContract;
      await callApi(contract, { params: { projectId, accountId } });
      setAccess(await callApi(getProjectAccessContract, { params: { projectId } }));
      announce(t(operation === "grant" ? "projects.access.granted" : "projects.access.revoked"));
    } catch (failure) {
      announce(problemSentence(failure, t, { fallback: "projects.access.changeFailed" }));
    } finally {
      setPending(false);
    }
  }

  return (
    <section aria-labelledby={id} className="grid gap-3">
      <h2 id={id} className="text-lg font-semibold">
        {t("projects.access.title")}
      </h2>
      {access === null && (
        <p className="text-sm text-muted-foreground">
          {t(failed ? "projects.access.loadFailed" : "projects.access.loading")}
        </p>
      )}
      {access?.visibility === "organization" && (
        <p className="text-sm">{t("projects.access.organization")}</p>
      )}
      {access?.visibility === "restricted" && (
        <>
          <p className="text-sm">{t("projects.access.restricted")}</p>
          <ProjectGrantPicker
            disabled={pending}
            excluded={new Set(access.directGrants.map((account) => account.id))}
            onSelect={(account) => void change(account.id, "grant")}
          />
          {access.directGrants.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("projects.access.empty")}</p>
          ) : (
            <ul className="grid gap-1">
              {access.directGrants.map((account) => (
                <li key={account.id} className="flex items-center justify-between gap-2 text-sm">
                  <span className="min-w-0 break-words">{account.name}</span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={pending}
                    aria-label={t("projects.access.revoke", { name: account.name })}
                    onClick={() => void change(account.id, "revoke")}
                  >
                    {t("projects.access.remove")}
                  </Button>
                </li>
              ))}
            </ul>
          )}
          <ProjectTeamGrants key={project.key} projectId={project.key} announce={announce} />
        </>
      )}
    </section>
  );
}
