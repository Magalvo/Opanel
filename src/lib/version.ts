import packageJson from "../../package.json";

/**
 * Symdeck's version, kept in package.json and nowhere else (WS-153, doc 0007 section 2).
 * Read on the server only: a client gets the string, never package.json.
 */
export const OPANEL_VERSION: string = packageJson.version;
