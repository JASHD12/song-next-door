// The servers of the browser tests are ended with everything they started, also on Windows, where there are no groups of programs.
import { spawn } from "node:child_process";
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";

const { alone, end } = createRequire(import.meta.url)("../../e2e/end.cjs") as {
  alone(platform?: string): object;
  end(server: { pid?: number | undefined; kill(): void; unref(): void } | undefined, platform?: string): void;
};
const PATH = process.env["PATH"];
let folder = "";
beforeEach(() => { folder = mkdtempSync(path.join(tmpdir(), "song-end-")); });
afterEach(() => { process.env["PATH"] = PATH; rmSync(folder, { recursive: true, force: true }); });

it.skipIf(process.platform === "win32")("on Windows it asks taskkill for the whole tree", () => {
  const said = path.join(folder, "said");
  writeFileSync(path.join(folder, "taskkill"), `#!/bin/sh\necho "$@" > '${said}'\n`);
  chmodSync(path.join(folder, "taskkill"), 0o755);
  process.env["PATH"] = `${folder}${path.delimiter}${PATH}`;
  const did: string[] = [];
  end({ pid: 4711, kill: () => did.push("kill"), unref: () => did.push("unref") }, "win32");
  expect(readFileSync(said, "utf8").trim()).toBe("/pid 4711 /T /F");
  expect(did).toEqual(["unref"]);
  expect(alone("win32")).not.toHaveProperty("detached");
});

it("if that is refused, the server itself is ended, and nobody waits for it", () => {
  const did: string[] = [];
  process.env["PATH"] = folder; // no taskkill here
  end({ pid: 2 ** 30, kill: () => did.push("kill"), unref: () => did.push("unref") }, "win32");
  expect(did).toEqual(["kill", "unref"]);
  end(undefined);
});

it("ends the server and its children on this computer", async () => {
  // A child of a child holds the pipe open for as long as it lives
  const inner = "setInterval(() => {}, 1000)", outer = `require("node:child_process").spawn(process.execPath, ["-e", ${JSON.stringify(inner)}], { stdio: "inherit" }); console.log("up"); ${inner}`;
  const server = spawn(process.execPath, ["-e", outer], { stdio: ["ignore", "pipe", "ignore"], ...alone() });
  await new Promise((up) => server.stdout.once("data", up));
  const closed = new Promise((done) => server.once("close", () => done("closed")));
  end(server);
  expect(await closed).toBe("closed");
});
