import { describe, expect, it } from "vitest";

import { ApiFailure } from "@/lib/api-client";
import { PROBLEM_CODES } from "@/lib/schemas/problem";

import { catalogs } from "./messages";
import { problemSentence, problemSentenceKey } from "./problem-sentence";
import { translatorFor } from "./translate";

const english = translatorFor("en");
const portuguese = translatorFor("pt-PT");

function failure(code: (typeof PROBLEM_CODES)[number] | null, status = 409): ApiFailure {
  return new ApiFailure({ status, code });
}

// WS-204 test 1: every Problem code has its Problem sentence in both languages.
describe("the Problem sentence of every Problem code (WS-204)", () => {
  it.each(PROBLEM_CODES)("says %s in English and European Portuguese", (code) => {
    const key = `problems.${code}` as const;

    expect(catalogs.en[key]).toBeTypeOf("string");
    expect(catalogs["pt-PT"][key]).toBeTypeOf("string");
    expect(catalogs["pt-PT"][key]).not.toBe(catalogs.en[key]);
    expect(english(key)).not.toMatch(/\{\w+\}/);
    expect(portuguese(key)).not.toMatch(/\{\w+\}/);
  });

  it.each(PROBLEM_CODES.filter((code) => !["internal_error", "invalid_request"].includes(code)))(
    "shows %s's sentence on a page that names none",
    (code) => {
      expect(problemSentenceKey(failure(code), { fallback: "board.moveFailed.other" })).toBe(
        `problems.${code}`,
      );
    },
  );

  // Owner, 2026-12-10 (WS-204 Deviations): these two say nothing the page's own sentence
  // does not, so they read it, as a failure with no code does.
  it.each(["internal_error", "invalid_request"] as const)(
    "shows the page's fallback for %s, unless the page names a sentence for it",
    (code) => {
      expect(
        problemSentence(failure(code, 500), english, {
          fallback: "board.moveFailed.other",
          values: { key: "OPA-2" },
        }),
      ).toBe("Could not move OPA-2. The board was refreshed.");
      expect(
        problemSentenceKey(failure(code, 500), {
          fallback: "board.moveFailed.other",
          overrides: { [code]: "sprints.complete.targetGone" },
        }),
      ).toBe("sprints.complete.targetGone");
    },
  );

  it("reads an archived project the same everywhere", () => {
    expect(
      problemSentence(failure("project_archived"), english, { fallback: "epics.saveFailed" }),
    ).toBe("The project is archived.");
    expect(
      problemSentence(failure("project_archived"), portuguese, { fallback: "epics.saveFailed" }),
    ).toBe("O projeto está arquivado.");
  });
});

// WS-204 test 2: a page's own sentence, its values, and its fallback.
describe("what a page adds to the Problem sentence (WS-204)", () => {
  it("shows the page's own sentence for a code it names", () => {
    expect(
      problemSentence(failure("version_conflict"), english, {
        fallback: "board.moveFailed.other",
        overrides: { version_conflict: "projects.settings.columns.conflict" },
      }),
    ).toBe("Someone else changed the columns. The list was refreshed.");
  });

  it("keeps the default for a code the page does not name", () => {
    expect(
      problemSentence(failure("sprints_disabled"), english, {
        fallback: "board.moveFailed.other",
        overrides: { version_conflict: "projects.settings.columns.conflict" },
      }),
    ).toBe("This project does not use sprints.");
  });

  it("puts the page's values in its sentence", () => {
    expect(
      problemSentence(failure("version_conflict"), english, {
        fallback: "board.moveFailed.other",
        overrides: { version_conflict: "sprints.failed.startConflict" },
        values: { name: "Sprint 4" },
      }),
    ).toBe("Someone else changed Sprint 4. The backlog was refreshed.");
  });

  it("puts the page's values in its fallback", () => {
    expect(
      problemSentence(new Error("offline"), english, {
        fallback: "board.moveFailed.other",
        values: { key: "SYM-7" },
      }),
    ).toBe(english("board.moveFailed.other", { key: "SYM-7" }));
  });

  it("shows the page's fallback for a failure with no code", () => {
    expect(problemSentence(failure(null, 502), english, { fallback: "epics.saveFailed" })).toBe(
      "Could not save the epic. Try again.",
    );
    expect(
      problemSentence(new TypeError("fetch failed"), portuguese, {
        fallback: "epics.saveFailed",
      }),
    ).toBe("Não foi possível guardar o épico. Tente novamente.");
    expect(problemSentenceKey(undefined, { fallback: "epics.saveFailed" })).toBe(
      "epics.saveFailed",
    );
  });
});
