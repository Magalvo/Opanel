// The SessionStart hook of .claude/settings.json (WS-175). Plain JavaScript, so that it always
// runs: the hook itself is session-start.ts, which Node.js 22.18 and later run as it is. Its
// stdout reaches the session as context, so an older Node.js is reported there.
const [major = 0, minor = 0] = process.versions.node.split(".").map(Number);
const supported = major > 23 || (major === 23 && minor >= 6) || (major === 22 && minor >= 18);

if (supported) {
  const { main } = await import("./session-start.ts");
  main();
} else {
  process.stdout.write(
    `The session-start hook needs Node.js 22.18 or later, not ${process.versions.node}: ` +
      "install the version in .nvmrc, then run `node --run bootstrap`.\n",
  );
}
