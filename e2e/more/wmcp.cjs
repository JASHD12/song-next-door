// Browser test 96: the doors for other programs, /mcp and /a2a. Open, they are tested in worker/test/mcp.spec.ts and tools/ask/mcp-files.spec.ts.
const assert = require("node:assert/strict");

module.exports = async ({ test, PLAIN, SIZES }) => {
  await test(96, "switched off, the doors for other programs leave no trace: the same answer as for any unknown address, and no file", async ({ base }) => {
    const { version } = await (await fetch(`${base}/data/version.json`)).json();
    const answer = async (path, method) => {
      const reply = await fetch(base + path, { method, ...(method === "POST" && { body: "{}", headers: { "content-type": "application/json" } }) });
      return { status: reply.status, headers: [...reply.headers].filter(([name]) => name !== "date"), body: await reply.text() };
    };
    for (const method of ["GET", "POST"]) {
      const unknown = await answer("/nothing-here", method);
      assert(unknown.status >= 400);
      for (const path of ["/mcp", "/a2a", "/.well-known/agent-card.json", `/data/${version}/mcp/search.bin`]) {
        const here = await answer(path, method);
        // What lies under /data/ has a header of its own, and only that
        if (path.startsWith("/data/")) assert.equal(here.status, unknown.status, `${method} ${path}`);
        else assert.deepEqual(here, unknown, `${method} ${path}`);
      }
    }
  }, { sites: [PLAIN], sizes: [SIZES[0]] });
};
