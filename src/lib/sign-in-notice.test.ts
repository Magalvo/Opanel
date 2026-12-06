import { describe, expect, it } from "vitest";

import { translate } from "./i18n";
import { signInNotice } from "./sign-in-notice";

function english(key: ReturnType<typeof signInNotice>): string | null {
  return key === null ? null : translate("en", key);
}

describe("signInNotice (WS-057)", () => {
  it("maps the two known notices to their messages (as catalog keys, WS-180)", () => {
    expect(english(signInNotice("password-set"))).toBe("Your password is set. Sign in with it.");
    expect(english(signInNotice("admin-created"))).toBe(
      "The administrator was created. Sign in with your password.",
    );
  });

  it.each([["anything else"], [""], [["password-set"]], [undefined], ["<b>hi</b>"]])(
    "maps %j to no message",
    (value) => {
      expect(signInNotice(value)).toBeNull();
    },
  );
});
