// The Compose project each file runs as, and the volume its database keeps its data in
// (WS-152): development and the example install must never share them. Reads the YAML as
// text, as check-image-pins.ts does.

export interface ComposeProject {
  readonly name: string;
  /** The volume Compose creates for the file's `db-data` volume: `<project>_db-data`. */
  readonly volume: string;
}

/** The top-level `name:` of a Compose file. */
export function composeProjectName(yaml: string): string {
  for (const line of yaml.split(/\r?\n/)) {
    const match = /^name:\s*(["']?)([\w.-]+)\1\s*(?:#.*)?$/.exec(line);
    if (match?.[2]) return match[2];
  }
  throw new Error("the Compose file has no top-level name");
}

export function composeProject(yaml: string): ComposeProject {
  const name = composeProjectName(yaml);
  return { name, volume: `${name}_db-data` };
}
