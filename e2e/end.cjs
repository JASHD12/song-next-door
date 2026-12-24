// Ends a local server of the browser tests, on every kind of computer. The server is one program that starts others, and all of them have to go: one that stays keeps its port, and the tests would never end.
const { execFileSync } = require("node:child_process");

/** How a server is started, so that it can be ended with all of its children. Windows has no groups of programs, and would open a window. */
const alone = (platform = process.platform) => (platform === "win32" ? { windowsHide: true } : { detached: true });

function end(server, platform = process.platform) {
  if (!server?.pid) return;
  try {
    if (platform === "win32") execFileSync("taskkill", ["/pid", String(server.pid), "/T", "/F"], { stdio: "ignore", timeout: 10_000 });
    else process.kill(-server.pid);
  } catch {
    server.kill(); // already gone, or the other way does not work here
  }
  server.unref(); // whatever happens, nobody waits for it
}

module.exports = { alone, end };
