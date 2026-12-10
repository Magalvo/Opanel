"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { useInterfaceLanguage } from "@/components/interface-language";
import { Button } from "@/components/ui/button";

/** What Save answered for one part: the project's new version, or why it did not save. */
export type SaveResult = { ok: true; version: number } | { ok: false; message: string };

type PartName = "details" | "triage";

/** The order Save sends the parts in (WS-199 section 3). */
const ORDER: readonly PartName[] = ["details", "triage"];

/** A section with fields, as the page's one Save sees it (WS-199 section 2). */
export interface SettingsPart {
  name: PartName;
  dirty: boolean;
  /** The project version the part's choices are based on. */
  version: number;
  /** The browser's own check: shows a message under the field and focuses it, or true. */
  check: () => boolean;
  /** Saves on `version`; answers the project's new version, or a failure. */
  save: (version: number) => Promise<SaveResult>;
  discard: () => void;
}

interface Outcome {
  saved: PartName[];
  failure: { name: PartName; message: string } | null;
}

/**
 * Saves the parts one after the other, each on the version the previous one answered,
 * starting from `start`. A part based on an older version than `start` kept its unsaved
 * choices through someone else's change (WS-049 section 5, WS-092 section 4): it is sent on
 * its own version, so it gets the conflict and shows the current values. A part ahead of
 * `start` (its own save answered before the frame read the project again) goes on the
 * newer of its version and the chain's.
 */
export async function saveInOrder(parts: readonly SettingsPart[], start: number): Promise<Outcome> {
  const saved: PartName[] = [];
  let current = start;
  for (const part of parts) {
    const base = part.version < start ? part.version : Math.max(current, part.version);
    const result = await part.save(base);
    if (!result.ok) return { saved, failure: { name: part.name, message: result.message } };
    saved.push(part.name);
    current = result.version;
  }
  return { saved, failure: null };
}

interface Registry {
  formId: string;
  register(name: PartName, read: () => SettingsPart | null): () => void;
  markDirty(name: PartName, dirty: boolean): void;
}

const SettingsFormContext = createContext<Registry | null>(null);

/**
 * Lets the page's Save send this section: pass `null` when the section is read-only for
 * this person, so it is never sent.
 */
export function useSettingsPart(part: SettingsPart | null): void {
  const form = useContext(SettingsFormContext);
  const latest = useRef(part);
  useLayoutEffect(() => {
    latest.current = part;
  });
  const name = part?.name;
  const dirty = part?.dirty ?? false;
  useEffect(() => {
    if (form === null || name === undefined) return;
    return form.register(name, () => latest.current);
  }, [form, name]);
  useEffect(() => {
    if (form === null || name === undefined) return;
    form.markDirty(name, dirty);
  }, [form, name, dirty]);
}

/** The id of the page's form, for a field whose Enter should save (the project's name). */
export function useSettingsFormId(): string | undefined {
  return useContext(SettingsFormContext)?.formId;
}

/**
 * The settings page's one Save (WS-199): its sections register what they would save, and
 * the bar under them, sticky to the bottom of the viewport, saves them in order and says
 * what happened. Its status line is also where the page's other sections announce.
 */
export function SettingsForm({
  projectVersion,
  canSave,
  message,
  announce,
  children,
}: Readonly<{
  projectVersion: number;
  canSave: boolean;
  message: string;
  announce: (message: string) => void;
  children: React.ReactNode;
}>) {
  const formId = useId();
  const { t } = useInterfaceLanguage();
  const parts = useRef(new Map<PartName, () => SettingsPart | null>());
  const [dirtyParts, setDirtyParts] = useState<ReadonlySet<PartName>>(new Set());
  const [pending, setPending] = useState(false);
  const saving = useRef(false);
  const anyDirty = dirtyParts.size > 0;

  const markDirty = useCallback((name: PartName, dirty: boolean) => {
    setDirtyParts((before) => {
      if (before.has(name) === dirty) return before;
      const after = new Set(before);
      if (dirty) after.add(name);
      else after.delete(name);
      return after;
    });
  }, []);

  const registry = useMemo<Registry>(
    () => ({
      formId,
      register(name, read) {
        parts.current.set(name, read);
        return () => {
          parts.current.delete(name);
          markDirty(name, false);
        };
      },
      markDirty,
    }),
    [formId, markDirty],
  );

  function dirtyInOrder(): SettingsPart[] {
    return ORDER.flatMap((name) => {
      const part = parts.current.get(name)?.();
      return part?.dirty === true ? [part] : [];
    });
  }

  async function save(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    // A ref, not the state: two submits in one tick both see the same render's state.
    if (saving.current) return;
    const dirty = dirtyInOrder();
    if (dirty.length === 0) return;
    if (!dirty.every((part) => part.check())) return;
    saving.current = true;
    setPending(true);
    try {
      const { saved, failure } = await saveInOrder(dirty, projectVersion);
      if (failure === null) {
        announce(t("projects.settings.saved"));
      } else if (saved.length === 0) {
        announce(failure.message);
      } else {
        // With two parts in a fixed order, only Details can be saved before a failure.
        announce(t("projects.settings.bar.detailsSavedTriageNot", { reason: failure.message }));
      }
    } finally {
      saving.current = false;
      setPending(false);
    }
  }

  function discard() {
    for (const part of dirtyInOrder()) part.discard();
  }

  return (
    <SettingsFormContext.Provider value={registry}>
      {children}
      <form
        id={formId}
        noValidate
        onSubmit={(event) => void save(event)}
        className="sticky bottom-0 flex flex-wrap items-center gap-2 border-t bg-background py-3"
      >
        {canSave && (
          <>
            <Button type="submit" disabled={!anyDirty || pending}>
              {t("projects.save")}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={!anyDirty || pending}
              onClick={discard}
            >
              {t("projects.settings.bar.discard")}
            </Button>
          </>
        )}
        <div role="status" className="min-h-5 text-sm text-muted-foreground">
          {message}
        </div>
      </form>
    </SettingsFormContext.Provider>
  );
}
