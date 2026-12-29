// Browser tests 130 to 130c: learning from likes and skips, docs/ML-PLAN.md, section 9. kit has everything that the tests in ../run.cjs use: see the list there.
const assert = require("node:assert/strict");
const { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } = require("node:fs");
const { tmpdir } = require("node:os");
const path = require("node:path");

module.exports = async (kit) => {
  const { test, end, sql, cards, dealt, ready, songsHere, fine, sleep, SIZES, PLAIN, TUM_HI_HO } = kit;
  const button = (part, name) => part.getByRole("button", { name, exact: true });
  const list = (id) => { const { version } = JSON.parse(readFileSync(path.join(PLAIN.folder, "data/version.json"), "utf8")); return JSON.parse(readFileSync(path.join(PLAIN.folder, `data/${version}/next/${id % 256}.json`), "utf8"))[id]; };
  /** Every vote that this page sends */
  const heard = (page, base) => { const sent = []; page.on("request", (q) => { if (q.url() === `${base}/api/event`) sent.push(JSON.parse(q.postData())); }); return sent; };

  await test(130, "learning is off: a vote has its seven parts and no more, nothing is asked for, no script and no page knows of it", async ({ page, tap, base }) => {
    const sent = heard(page, base), asked = [];
    page.on("request", (q) => asked.push(q.url()));
    await page.goto(`${base}/?song=${TUM_HI_HO}`);
    await dealt(page);
    for (let i = 1; i < 5; i++) await tap(button(cards(page).nth(i), i % 2 ? "Like" : "Skip"));
    await page.waitForLoadState("networkidle");
    assert.equal(sent.length, 4);
    for (const vote of sent) assert.deepEqual(Object.keys(vote).sort(), ["card", "from", "kind", "sid", "src", "to", "version"].sort());
    assert.deepEqual(asked.filter((url) => url.includes("learned")), []);
    assert.deepEqual(sql(`SELECT count(*) AS n FROM tries`), [{ n: 0 }]);
    assert(!readdirSync(PLAIN.folder).includes("learned"));
    for (const name of readdirSync(path.join(PLAIN.folder, "assets")).filter((name) => name.endsWith(".js"))) assert.doesNotMatch(readFileSync(path.join(PLAIN.folder, "assets", name), "utf8"), /chance:|"draw"|`draw`|learned/, name);
    for (const name of ["about", "privacy"]) assert.doesNotMatch(readFileSync(path.join(PLAIN.folder, `${name}.html`), "utf8"), /second note|part of a comparison/);
  });

  const folder = mkdtempSync(path.join(tmpdir(), "song-learned-"));
  const file = path.join(folder, "learned.json");
  const port = PLAIN.port + 2; // as in wappjson.cjs, whose server has stopped by now
  const LEARNS = { name: "learns", base: `http://localhost:${port}`, port, switches: ["without-full-songs", { VITE_LEARN: "on", VITE_LEARNED_FILE: file }], vars: ["--var", "LEARN:on"] };
  try {
    await test("130b", "switched on, a drawn card is voted for with its chance, and our server keeps it without the number of the page load; Privacy says so", async (v) => {
      const { page, tap, base } = v;
      const sent = heard(page, base);
      await page.goto(`${base}/?song=${TUM_HI_HO}`);
      const [first] = await dealt(page);
      const songs = await songsHere(page);
      assert.equal(first, `song-${list(TUM_HI_HO)[0][0]}`, "card 1 is always today's engine's best");
      for (let i = 0; i < 5; i++) await tap(button(cards(page).nth(i), i % 2 ? "Like" : "Skip"));
      await page.waitForLoadState("networkidle");
      assert.equal(sent.length, 5);
      const [draw, ...others] = sent.filter((vote) => vote.arm);
      assert.deepEqual([others.length, draw.arm, draw.step, draw.src], [0, "draw", 0, "engine"]);
      assert(draw.chance >= 167 && draw.chance <= 250, `${draw.chance}`); // the well-known song may be one of the six
      assert.equal(draw.to, songs[draw.card].id);
      const kept = () => sql(`SELECT from_id, to_id, card, arm, chance, step, liked FROM tries WHERE to_id = ${draw.to} AND card = ${draw.card} AND part = ${parseInt(draw.sid.slice(0, 2), 16) % 64}`, LEARNS);
      for (let i = 0; !kept().length && i < 20; i++) await sleep(100);
      assert.deepEqual(kept(), [{ from_id: TUM_HI_HO, to_id: draw.to, card: draw.card, arm: "draw", chance: draw.chance, step: 0, liked: draw.kind === "like" ? 1 : 0 }]);
      assert.deepEqual(sql(`SELECT version FROM events WHERE sid = '${draw.sid}' AND length(version) > 10`, LEARNS), [{ version: `${draw.version}+draw` }]);
      const more = await dealt(page);
      await tap(button(page, "Five more"));
      assert.equal((await dealt(page, more)).length, 5);
      for (const colorScheme of ["light", "dark"]) {
        await page.emulateMedia({ colorScheme });
        await page.goto(`${base}/privacy`);
        await page.getByRole("heading", { name: "Our picks learn from likes and skips" }).waitFor();
        await fine(v, `Privacy, ${colorScheme}`);
      }
    }, { sites: [LEARNS] });
  } finally {
    end(LEARNS.server);
    delete LEARNS.server;
  }

  // The six songs behind the best one, in the opposite order: such a step could never come in at once, but the test sees it well
  const { version } = JSON.parse(readFileSync(path.join(__dirname, "../../site/public/data/version.json"), "utf8"));
  const example = JSON.parse(readFileSync(path.join(__dirname, "../../check/learn.json"), "utf8")).pools;
  const songs = JSON.parse(readFileSync(path.join(__dirname, `../../site/public/data/${version}/songs.json`), "utf8")).songs;
  const [row, pool] = example.find(([, pool]) => pool);
  const start = songs[row][0], turned = [...pool].reverse().map((r) => songs[r][0]);
  writeFileSync(file, JSON.stringify({ version, step: 3, before: 0, orders: { [start]: "543210" } }));
  const TWO = { ...LEARNS, name: "learned" };
  try {
    await test("130c", "with a learned order, its next pick and that of today's engine stand on one page in about half of the visits, and the votes say which is which", async ({ page, tap, base }) => {
      const sent = heard(page, base);
      const file = page.waitForResponse((r) => r.url() === `${base}/learned/${version}-3.json`);
      await page.goto(base);
      await ready(page);
      assert.equal((await file).status(), 200);
      let both = 0, drawn = 0;
      for (let i = 0; i < 40 && !(both && drawn); i++) {
        await page.goto(base);
        await ready(page);
        await page.waitForLoadState("networkidle"); // the learned order is there
        await page.evaluate((id) => { history.pushState(null, "", `/?song=${id}`); dispatchEvent(new PopStateEvent("popstate")); }, start);
        await dealt(page);
        const from = sent.length;
        for (let n = 1; n < 5; n++) await tap(button(cards(page).nth(n), "Skip"));
        for (let w = 0; sent.length < from + 4 && w < 50; w++) await sleep(50);
        const votes = sent.slice(from).filter((vote) => vote.arm);
        assert(votes.every(({ step }) => step === 3));
        if (votes.length === 1) drawn++;
        else {
          both++;
          const of = (arm) => votes.find((vote) => vote.arm === arm).to;
          assert.deepEqual([votes.length, of("today") === of("new")], [2, false]);
          assert(turned.slice(0, 3).includes(of("new")) && turned.slice(3).includes(of("today")), JSON.stringify(votes));
        }
      }
      assert(both && drawn, `${both} pages with two engines, ${drawn} with a drawn card`);
    }, { sizes: [SIZES[0]], sites: [TWO] });
  } finally {
    end(TWO.server);
    rmSync(folder, { recursive: true, force: true });
  }
};
