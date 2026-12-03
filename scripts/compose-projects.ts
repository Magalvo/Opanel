// The Compose project each file runs as, and the volume its database keeps its data in
// (WS-152): development and the example install must never share them.

export interface ComposeProject {
  readonly name: string;
  /** The volume Compose creates for the `db-data` volume of the file. */
  readonly volume: string;
}

export function composeProjectName(yaml: string): string {
  throw new Error(`not implemented: ${String(yaml.length)}`);
}

export function composeProject(yaml: string): ComposeProject {
  throw new Error(`not implemented: ${String(yaml.length)}`);
}
