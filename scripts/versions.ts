// Symdeck's version (WS-153, doc 0007 section 1): `MAJOR.MINOR.PATCH`, or a release
// candidate `MAJOR.MINOR.PATCH-rc.N`. Numbers have no leading zeros; `N` starts at 1.

const VERSION = /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)(?:-rc\.[1-9]\d*)?$/;

export function isVersion(text: string): boolean {
  return VERSION.test(text);
}

/** Compares two valid versions: negative when `a` is older, positive when newer. */
export function compareVersions(a: string, b: string): number {
  const parts = (text: string) => {
    const [core = "", rc] = text.split("-rc.");
    const numbers = core.split(".").map(Number);
    // A release candidate comes before its release.
    return [...numbers, rc === undefined ? Number.POSITIVE_INFINITY : Number(rc)];
  };
  const left = parts(a);
  const right = parts(b);
  for (let index = 0; index < left.length; index += 1) {
    const difference = (left[index] ?? 0) - (right[index] ?? 0);
    if (difference !== 0) return difference;
  }
  return 0;
}
