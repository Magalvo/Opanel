import { formatTimestamp, type InterfaceLanguage, type MessageKey, translate } from "@/lib/i18n";
import type { BugReportOutcome, OriginLayer, Severity } from "@/lib/schemas/bug-reports";

// The words the board's cards and the task detail use for bugs (WS-091 section 1).

export const SEVERITY_LABELS: Record<Severity, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
  critical: "Critical",
};

/** Each severity in the catalog (WS-182); `SEVERITY_LABELS` stays for unmoved screens. */
export const SEVERITY_KEYS: Record<Severity, MessageKey> = {
  low: "taskMeta.severity.low",
  medium: "taskMeta.severity.medium",
  high: "taskMeta.severity.high",
  critical: "taskMeta.severity.critical",
};

/** Each layer a report names, in the catalog (WS-184). */
export const LAYER_KEYS: Record<OriginLayer, MessageKey> = {
  frontend: "taskPage.reports.layer.frontend",
  api: "taskPage.reports.layer.api",
  backend: "taskPage.reports.layer.backend",
  unknown: "taskPage.reports.layer.unknown",
};

/** What a report did, in the catalog (WS-184). */
export const OUTCOME_KEYS: Record<BugReportOutcome, MessageKey> = {
  created: "taskPage.reports.outcome.created",
  deduplicated: "taskPage.reports.outcome.deduplicated",
};

/** "Reported once, on …" or "Reported 3 times, last on …", in the interface language. */
export function reportedText(
  language: InterfaceLanguage,
  occurrences: number,
  lastReportedAt: string | null,
): string {
  const time = lastReportedAt === null ? null : formatTimestamp(language, lastReportedAt);
  if (occurrences === 1) {
    return time === null
      ? translate(language, "taskPage.reported.once")
      : translate(language, "taskPage.reported.onceOn", { time });
  }
  return time === null
    ? translate(language, "taskPage.reported.times", { count: occurrences })
    : translate(language, "taskPage.reported.timesLastOn", { count: occurrences, time });
}

/** The agent's confidence as a whole percentage, in the interface language. */
export function confidenceText(language: InterfaceLanguage, confidence: number | null): string {
  return confidence === null
    ? translate(language, "taskPage.reports.notGiven")
    : new Intl.NumberFormat(language, { style: "percent", maximumFractionDigits: 0 }).format(
        confidence,
      );
}
