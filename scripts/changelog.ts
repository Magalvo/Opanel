// CHANGELOG.md (WS-153, doc 0007 section 4).

export function changelogProblems(markdown: string): string[] {
  throw new Error(`not implemented: ${String(markdown.length)}`);
}

export function changelogSection(markdown: string, version: string): string | null {
  throw new Error(`not implemented: ${String(markdown.length)} ${version}`);
}
