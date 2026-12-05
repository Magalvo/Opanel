// `node --run bootstrap` (WS-174). Plain JavaScript, so that an older Node.js still says what
// to install; the command itself is bootstrap.ts, which Node.js 22.18 and later run as it is.
const [major = 0, minor = 0] = process.versions.node.split(".").map(Number);
const supported = major > 23 || (major === 23 && minor >= 6) || (major === 22 && minor >= 18);

if (supported) {
  const { main } = await import("./bootstrap.ts");
  process.exitCode = await main(process.argv.slice(2));
} else {
  console.error(
    `Node.js ${process.versions.node} cannot run this command: install Node.js 22.18 or later ` +
      "(the version in .nvmrc), then run `node --run bootstrap` again.",
  );
  process.exitCode = 1;
}
