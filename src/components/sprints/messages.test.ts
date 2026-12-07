import { describe, expect, it } from "vitest";

import { ApiFailure } from "@/lib/api-client";
import { translatorFor } from "@/lib/i18n";
import type { ProblemCode } from "@/lib/schemas/problem";

import { sprintManagementUnavailable, sprintRuleSentence } from "./messages";

describe("sprint confirmation availability (WS-149)", () => {
  it("distinguishes archiving from losing permission", () => {
    expect(sprintManagementUnavailable(true)).toBe("The project is archived.");
    expect(sprintManagementUnavailable(false)).toBe("You can no longer manage sprints.");
  });
});

describe("the sentences of the sprint rules (WS-144 section 9, test 11)", () => {
  it("explains each of the four codes in words", () => {
    const sentence = (code: ProblemCode) =>
      sprintRuleSentence(new ApiFailure({ status: 409, code }));

    expect(sentence("no_active_sprint")).toBe(
      "No sprint is active. Start one from the backlog to put tasks on the board.",
    );
    expect(sentence("subtask_follows_parent")).toBe(
      "A sub-task stays where its parent is. Move the parent instead.",
    );
    expect(sentence("sprint_completed")).toBe("This task belongs to a completed sprint's record.");
    expect(sentence("sprints_disabled")).toBe("This project does not use sprints.");
  });

  it("has nothing to say about any other failure", () => {
    expect(
      sprintRuleSentence(new ApiFailure({ status: 409, code: "version_conflict" })),
    ).toBeNull();
    expect(sprintRuleSentence(new Error("offline"))).toBeNull();
  });
});

// WS-184 test 9: the same sentences in the reader's language, English without one.
describe("the sentences of the sprint rules in the interface language (WS-184)", () => {
  it("says each refusal in Portuguese with a Portuguese translator", () => {
    const failure = new ApiFailure({ status: 409, code: "sprints_disabled" });

    expect(sprintRuleSentence(failure, translatorFor("pt-PT"))).toBe(
      "Este projeto não usa sprints.",
    );
    expect(sprintRuleSentence(failure)).toBe("This project does not use sprints.");
    expect(
      sprintRuleSentence(
        new ApiFailure({ status: 409, code: "version_conflict" }),
        translatorFor("pt-PT"),
      ),
    ).toBeNull();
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
