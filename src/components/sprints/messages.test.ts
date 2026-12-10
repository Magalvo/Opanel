import { describe, expect, it } from "vitest";

import { ApiFailure } from "@/lib/api-client";
import { translatorFor } from "@/lib/i18n";
import { problemSentence } from "@/lib/i18n/problem-sentence";
import type { ProblemCode } from "@/lib/schemas/problem";

import { sprintManagementUnavailable } from "./messages";

const english = translatorFor("en");

describe("sprint confirmation availability (WS-149)", () => {
  it("distinguishes archiving from losing permission", () => {
    expect(sprintManagementUnavailable(true)).toBe("The project is archived.");
    expect(sprintManagementUnavailable(false)).toBe("You can no longer manage sprints.");
  });
});

// WS-144 section 9, test 11, now through the Problem sentence (WS-204).
describe("the sentences of the sprint rules (WS-144 section 9, test 11)", () => {
  const sentence = (code: ProblemCode, t = english) =>
    problemSentence(new ApiFailure({ status: 409, code }), t, {
      fallback: "board.moveFailed.other",
    });

  it("explains each of the four codes in words", () => {
    expect(sentence("no_active_sprint")).toBe(
      "No sprint is active. Start one from the backlog to put tasks on the board.",
    );
    expect(sentence("subtask_follows_parent")).toBe(
      "A sub-task stays where its parent is. Move the parent instead.",
    );
    expect(sentence("sprint_completed")).toBe("This task belongs to a completed sprint's record.");
    expect(sentence("sprints_disabled")).toBe("This project does not use sprints.");
  });

  it("leaves any other failure to its own sentence", () => {
    expect(sentence("version_conflict")).toBe(
      "Someone changed this meanwhile. Reload to see their change.",
    );
  });

  // WS-184 test 9: the same sentences in the reader's language.
  it("says each refusal in Portuguese with a Portuguese translator", () => {
    expect(sentence("sprints_disabled", translatorFor("pt-PT"))).toBe(
      "Este projeto não usa sprints.",
    );
  });
});

// WS-188: the rest of the sprint sentences in the reader's language, English without one.
describe("why a sprint confirmation can no longer be used, in the interface language (WS-188)", () => {
  it("says it in Portuguese with a Portuguese translator", () => {
    const t = translatorFor("pt-PT");
    expect(sprintManagementUnavailable(true, t)).toBe("O projeto está arquivado.");
    expect(sprintManagementUnavailable(false, t)).toBe("Já não pode gerir sprints.");
  });
});
