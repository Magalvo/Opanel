import { describe, expect, it } from "vitest";

import { formatTimestamp, translate } from "@/lib/i18n";
import { BUG_REPORT_OUTCOMES, ORIGIN_LAYERS, SEVERITIES } from "@/lib/schemas/bug-reports";

import {
  confidenceText,
  LAYER_KEYS,
  OUTCOME_KEYS,
  reportedText,
  SEVERITY_KEYS,
} from "./bug-labels";

describe("bug labels (WS-091 section 1)", () => {
  it("names every severity, layer and outcome", () => {
    expect(SEVERITIES.map((severity) => translate("en", SEVERITY_KEYS[severity]))).toEqual([
      "Low",
      "Medium",
      "High",
      "Critical",
    ]);
    expect(ORIGIN_LAYERS.map((layer) => translate("en", LAYER_KEYS[layer]))).toEqual([
      "Frontend",
      "API",
      "Backend",
      "Unknown",
    ]);
    expect(BUG_REPORT_OUTCOMES.map((outcome) => translate("en", OUTCOME_KEYS[outcome]))).toEqual([
      "New bug",
      "Repeat",
    ]);
  });

  it("says how often and when a task was reported", () => {
    const at = "2026-11-20T10:00:00.000Z";
    const time = formatTimestamp("en", at);

    expect(reportedText("en", 1, at)).toBe(`Reported once, on ${time}`);
    expect(reportedText("en", 3, at)).toBe(`Reported 3 times, last on ${time}`);
    expect(reportedText("en", 3, null)).toBe("Reported 3 times");
  });

  it("gives confidence as a whole percentage, or says it was not given", () => {
    expect(confidenceText("en", 0.8)).toBe("80%");
    expect(confidenceText("en", 1)).toBe("100%");
    expect(confidenceText("en", 0)).toBe("0%");
    expect(confidenceText("en", 0.125)).toBe("13%");
    expect(confidenceText("en", null)).toBe("Not given");
  });

  // WS-184 test 5: the same in Portuguese, the time written in Portuguese.
  it("says it in the interface language", () => {
    const at = "2026-11-20T10:00:00.000Z";
    const time = formatTimestamp("pt-PT", at);

    expect(reportedText("pt-PT", 1, at)).toBe(`Reportado uma vez, em ${time}`);
    expect(reportedText("pt-PT", 3, at)).toBe(`Reportado 3 vezes, a última em ${time}`);
    expect(reportedText("pt-PT", 1, null)).toBe("Reportado uma vez");
    expect(confidenceText("pt-PT", 0.8)).toBe(
      new Intl.NumberFormat("pt-PT", { style: "percent" }).format(0.8),
    );
    expect(confidenceText("pt-PT", null)).toBe("Não indicada");
    expect(translate("pt-PT", OUTCOME_KEYS.created)).toBe("Novo erro");
  });
});
