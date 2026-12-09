import { describe, expect, it, vi } from "vitest";

import { saveInOrder, type SaveResult, type SettingsPart } from "./settings-form";

function part(
  name: SettingsPart["name"],
  version: number,
  answer: (on: number) => SaveResult,
): SettingsPart & { save: ReturnType<typeof vi.fn<SettingsPart["save"]>> } {
  return {
    name,
    dirty: true,
    version,
    check: () => true,
    save: vi.fn<SettingsPart["save"]>((on) => Promise.resolve(answer(on))),
    discard: () => undefined,
  };
}

describe("saveInOrder (WS-199 section 3)", () => {
  it("saves each part on the version the previous one answered", async () => {
    const details = part("details", 3, () => ({ ok: true, version: 4 }));
    const triage = part("triage", 3, (on) => ({ ok: true, version: on + 1 }));

    const outcome = await saveInOrder([details, triage], 3);

    expect(details.save).toHaveBeenCalledWith(3);
    expect(triage.save).toHaveBeenCalledWith(4);
    expect(outcome).toEqual({ saved: ["details", "triage"], failure: null });
  });

  it("stops at the first failure, naming what was saved before it", async () => {
    const details = part("details", 3, () => ({ ok: true, version: 4 }));
    const triage = part("triage", 3, () => ({ ok: false, message: "No such team." }));

    expect(await saveInOrder([details, triage], 3)).toEqual({
      saved: ["details"],
      failure: { name: "triage", message: "No such team." },
    });
  });

  it("sends nothing after a part that failed first", async () => {
    const details = part("details", 3, () => ({ ok: false, message: "Conflict." }));
    const triage = part("triage", 3, () => ({ ok: true, version: 5 }));

    expect(await saveInOrder([details, triage], 3)).toEqual({
      saved: [],
      failure: { name: "details", message: "Conflict." },
    });
    expect(triage.save).not.toHaveBeenCalled();
  });

  it("sends a part that kept an older version on that version, so it gets the conflict", async () => {
    const details = part("details", 4, () => ({ ok: true, version: 5 }));
    const triage = part("triage", 3, () => ({ ok: false, message: "Changed." }));

    await saveInOrder([details, triage], 4);

    expect(details.save).toHaveBeenCalledWith(4);
    expect(triage.save).toHaveBeenCalledWith(3);
  });

  it("sends a part ahead of the start on its own newer version", async () => {
    const details = part("details", 5, () => ({ ok: true, version: 6 }));

    await saveInOrder([details], 4);

    expect(details.save).toHaveBeenCalledWith(5);
  });
});
