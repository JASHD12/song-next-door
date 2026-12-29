// Browser tests 97 to 97g: a spoken wish in "Ask for a song". It has a switch of its own, so 97 looks at a site with the assistant and without the
// microphone. Chromium brings a pretend microphone that beeps (run.cjs starts it so); the small one without a window has none, and gets one here. Behind the page stands our server's own code with a stand-in for
// Cloudflare's model, which hears "Arijit Singh ke romantic gaane" in every sound: tools/ask/stand-in-server.ts. No test asks a real model.
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { readdirSync, readFileSync } = require("node:fs");
const path = require("node:path");
const { gzipSync } = require("node:zlib");
const { alone } = require("../end.cjs");

module.exports = async (kit) => {
  const { test, end, fine, sleep, SIZES, PLAIN } = kit;
  const only = process.env.E2E_ONLY?.split(",");
  if (only && !only.some((n) => /^97[a-z]?$/.test(n))) return;
  const ADDRESS = "/?my=ask", HEARD = "Arijit Singh ke romantic gaane", MODELS = PLAIN.port + 7;
  const site = (name, more, port) => ({ name, base: `http://localhost:${port}`, port, switches: ["without-full-songs", { VITE_ASK: "on", ...more }] });
  const TYPED = site("typed", { VITE_ASK_MIC: "off" }, PLAIN.port + 5), SPOKEN = site("spoken", { VITE_ASK_MIC: "on" }, PLAIN.port + 6);
  const root = path.join(__dirname, "../..");
  const models = spawn(process.execPath, ["--experimental-transform-types", "--no-warnings", path.join(root, "tools/ask/stand-in-server.ts"), String(MODELS)], { cwd: root, stdio: ["ignore", "ignore", "ignore"], ...alone() });

  const button = (page, name) => page.getByRole("button", { name, exact: true });
  const box = (page) => page.locator("#wish");
  const mic = (page) => page.locator("#mic");
  const status = (page) => page.locator(".mic [role=status]");
  const says = (page, text) => status(page).filter({ hasText: text }).waitFor({ timeout: 15_000 }).catch(async () => { throw new Error(`instead of "${text}" it says "${await status(page).innerText()}"`); });
  /** How our server answers from now on. sound: only for speech */
  const way = async (page, name, sound = name) => {
    await page.unroute("**/api/ask");
    await page.unroute("**/api/ask/speech");
    await page.route("**/api/ask", (route) => route.continue({ url: `http://localhost:${MODELS}/${name}/api/ask` }));
    await page.route("**/api/ask/speech", (route) => (sound === "gone" ? route.abort("internetdisconnected") : typeof sound === "object" ? route.fulfill(sound) : route.continue({ url: `http://localhost:${MODELS}/${sound}/api/ask/speech` })));
  };
  /** What the pretend microphone does, and how often the page has asked for it. silent: it is on and hears nothing */
  const ready = new WeakSet();
  const microphone = async (page) => { if (!ready.has(page)) { ready.add(page); await page.addInitScript(pretend); } };
  const pretend = () => {
    window.asked = 0;
    window.tracks = [];
    /** Sound without a device: silence, or the same beeps as Chromium's pretend microphone */
    const made = (beeps) => {
      const sound = new AudioContext(), out = sound.createMediaStreamDestination(), loud = new GainNode(sound, { gain: 0 }), hum = new OscillatorNode(sound);
      hum.connect(loud).connect(out);
      hum.start();
      if (beeps) for (let t = 0.5; t < 15; t += 0.5) { loud.gain.setValueAtTime(0.3, sound.currentTime + t); loud.gain.setValueAtTime(0, sound.currentTime + t + 0.12); }
      return out.stream;
    };
    /** The small Chromium that Playwright starts without a window has no microphones at all. There the answer to the browser's question counts, and we beep ourselves */
    const small = async () => {
      if ((await navigator.permissions.query({ name: "microphone" })).state !== "granted") throw new DOMException("no", "NotAllowedError");
      return made(true);
    };
    const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = async (what) => {
      window.asked++;
      const { kind } = window;
      if (kind === "missing") throw new DOMException("none", "NotFoundError");
      if (kind === "broken") throw new DOMException("in use", "NotReadableError");
      const stream = kind === "silent" ? made(false) : await real(what).catch((error) => { if (error.name !== "NotSupportedError") throw error; return small(); });
      window.tracks.push(...stream.getTracks());
      return stream;
    };
  };
  const asked = (page) => page.evaluate(() => window.asked);
  const open = async ({ page, tap, base, context }, { allow = true, kind = "real", how = "ok", sound = how } = {}) => {
    if (allow) await context.grantPermissions(["microphone"], { origin: base });
    await microphone(page);
    await way(page, how, sound);
    await page.goto(base + ADDRESS);
    await button(page, "Yes, I agree").waitFor();
    await sleep(450); // no tap counts in the first moment
    await tap(button(page, "Yes, I agree"));
    await mic(page).waitFor();
    await page.evaluate((kind) => { window.kind = kind; }, kind);
  };
  /** The pretend microphone beeps twice a second, a tenth of a second long. One beep alone counts as a click and not as a voice */
  const speak = async ({ page, tap }, ms = 2500) => {
    await tap(mic(page));
    await says(page, "Listening.");
    await sleep(ms);
    await tap(mic(page));
  };
  const listening = (page) => page.evaluate(() => window.tracks.some((t) => t.readyState === "live"));

  try {
    for (let i = 0; !(await fetch(`http://localhost:${MODELS}/ok/api/ask`).then((r) => r.ok, () => false)); i++) { assert(i < 120, "the pretend models did not start"); await sleep(250); }

    await test(97, "the assistant is on and the microphone off: no button, no header, no file, no word about it, and its address is one that we do not have", async ({ page, tap, base }) => {
      const files = readdirSync(path.join(TYPED.folder, "assets")), code = files.filter((f) => /\.(js|css)$/.test(f)).map((f) => readFileSync(path.join(TYPED.folder, "assets", f), "utf8")).join("\n");
      assert.deepEqual(files.filter((f) => /^mic-/.test(f)), []);
      assert.doesNotMatch(code + readFileSync(path.join(TYPED.folder, "privacy.html"), "utf8"), /getUserMedia|MediaRecorder|ask\/speech|Whisper|microphone/i);
      assert.equal(readFileSync(path.join(TYPED.folder, "_headers"), "utf8"), readFileSync(path.join(root, "site/public/_headers"), "utf8"));
      assert.equal(readFileSync(path.join(PLAIN.folder ?? TYPED.folder, "_headers"), "utf8"), readFileSync(path.join(root, "site/public/_headers"), "utf8"));
      assert.equal((await fetch(base)).headers.get("permissions-policy"), null);
      assert.equal((await fetch(`${base}/api/ask/speech`, { method: "POST", body: "x", headers: { origin: base } })).status, 404);
      await way(page, "ok");
      await page.goto(base + ADDRESS);
      await button(page, "Yes, I agree").waitFor();
      assert.doesNotMatch(await page.locator(".told-first").innerText(), /speak|microphone|sound/i);
      await sleep(450);
      await tap(button(page, "Yes, I agree"));
      await box(page).waitFor();
      await sleep(300);
      assert.equal(await mic(page).count(), 0);
    }, { sites: [TYPED], sizes: [SIZES[0]] });

    const on = { sites: [SPOKEN] };

    await test("97b", "a spoken wish: nothing before the tap, then listening, then the words in the box, which can be changed and are sent only by Ask", async (v) => {
      const { page, tap, base } = v, sent = [];
      page.on("request", (r) => { if (r.method() === "POST") sent.push({ at: new URL(r.url()).pathname, own: r.url().startsWith(base), type: r.headers()["content-type"], notice: r.headers()["x-notice"], body: r.postDataBuffer() }); });
      const reply = await fetch(base);
      assert.equal(reply.headers.get("permissions-policy"), "microphone=(self)");
      assert.match(reply.headers.get("content-security-policy"), /^default-src 'self'/);
      await page.goto(base + ADDRESS); // before the yes there is only the notice, and it says it all
      await open(v);
      assert.equal(await asked(page), 0, "the page asked for the microphone before a tap");
      assert.equal(await page.evaluate(() => JSON.parse(localStorage["song-next-door"]).wishes), 2);
      await speak(v);
      await says(page, "Is this right? Change it if not, then tap Ask.");
      assert.equal(await box(page).inputValue(), HEARD);
      assert.equal(await listening(page), false, "the microphone is still on");
      const [speech] = sent;
      assert.deepEqual([sent.length, speech.at, speech.own, speech.type, speech.notice, speech.body.subarray(0, 4).toString()], [1, "/api/ask/speech", true, "audio/wav", "2", "RIFF"]);
      assert(speech.body.length > 44 + 16_000 && speech.body.length < 44 + 96_000, `${speech.body.length} bytes for two and a half seconds`);
      // It is the visitor's text now
      await box(page).fill("Kumar Sanu in the nineties");
      await tap(button(page, "Ask"));
      await page.locator('.answer[aria-busy="false"]').waitFor({ timeout: 30_000 });
      assert.equal(await page.locator(".answer .card").count(), 5);
      const wishes = sent.slice(1).map(({ body }) => JSON.parse(body.toString()));
      assert.deepEqual(wishes.map(({ wish, agreed }) => [wish, agreed]), [["Kumar Sanu in the nineties", 1], ["Kumar Sanu in the nineties", 1]]);
      // What is said after an answer goes behind what is typed already
      await box(page).fill("but by");
      await speak(v);
      await says(page, "Is this right?");
      assert.equal(await box(page).inputValue(), `but by ${HEARD}`);
      const kept = await page.evaluate(() => JSON.stringify([location.href, history.state, { ...localStorage }, { ...sessionStorage }, document.cookie]));
      assert.doesNotMatch(kept, /romantic|RIFF/i);
    }, on);

    await test("97c", "the notice says where the sound goes, a yes to the older notice is not enough, and Privacy says the same", async (v) => {
      const { page, base } = v;
      await way(page, "ok");
      await page.addInitScript(() => { localStorage["song-next-door"] ??= JSON.stringify({ wishes: 1 }); });
      await page.goto(base + ADDRESS);
      await button(page, "Yes, I agree").waitFor();
      assert.equal(await box(page).count() + (await mic(page).count()), 0);
      const told = await page.locator(".told-first").innerText();
      for (const words of [/After a tap on “Speak” the microphone listens for 10 seconds at most\./, /The sound goes to our server, and from there to a second AI model at Cloudflare, Whisper large v3 turbo,/, /We do not store the sound\./, /You see the words before you ask\./, /write and say nothing private/, /fewer when many of them are spoken/]) assert.match(told, words);
      await fine(v, "the notice");
      await page.goto(`${base}/privacy`);
      const text = await page.locator("main").innerText();
      for (const words of [/for 10 seconds at most/, /Whisper large v3 turbo, which turns it into words/, /We never store it, and neither the sound nor the words come into our logs\./]) assert.match(text, words);
      assert.doesNotMatch(await page.content(), /%[A-Z]+%|<!--/);
    }, on);

    await test("97d", "it stops by itself after ten seconds, and when the page is left or hidden, and then nothing is sent", async (v) => {
      const { page, tap } = v;
      let sounds = 0, long = 0;
      page.on("request", (r) => { if (r.url().endsWith("/speech")) { sounds++; long = r.postDataBuffer().length; } });
      await open(v);
      await tap(mic(page));
      await says(page, "Listening.");
      const began = Date.now();
      await status(page).filter({ hasText: "Is this right?" }).waitFor({ timeout: 20_000 });
      assert(Date.now() - began > 9000 && Date.now() - began < 16_000, `${Date.now() - began} ms`);
      assert(sounds === 1 && long > 44 + 250_000 && long <= 44 + 320_000, `${long} bytes`);
      // Another tab
      await tap(mic(page));
      await says(page, "Listening.");
      await page.evaluate(() => { Object.defineProperty(document, "hidden", { value: true, configurable: true }); document.dispatchEvent(new Event("visibilitychange")); delete document.hidden; });
      await button(page, "Speak").waitFor();
      assert.equal(await listening(page), false);
      // Another page, in the middle of it
      await tap(mic(page));
      await says(page, "Listening.");
      await tap(page.getByRole("link", { name: "Mixes" }).first());
      await box(page).waitFor({ state: "detached" });
      await sleep(400);
      assert.equal(await listening(page), false);
      assert.equal(sounds, 1, "something was sent although the visitor had left");
    }, { ...on, sizes: [SIZES[0]] });

    await test("97e", "not allowed, no microphone, in use, silence, no words, day used up, no connection: plain words, and typing goes on as before", async (v) => {
      const { page, tap, context } = v;
      const typing = async (what) => {
        await button(page, "Speak").waitFor();
        await box(page).fill("typed instead");
        await fine(v, what);
        assert.equal(await box(page).inputValue(), "typed instead");
        await box(page).fill("");
      };
      const fresh = async (how) => { await page.evaluate(() => localStorage.clear()).catch(() => {}); await open(v, how); };
      let sounds = 0;
      page.on("request", (r) => { if (r.url().endsWith("/speech")) sounds++; });
      await context.clearPermissions();
      for (const [how, words] of [
        [{ allow: false }, "The microphone is not allowed here."],
        [{ kind: "missing" }, "We found no microphone. Type your wish instead."],
        [{ kind: "broken" }, "The microphone does not work right now."],
      ]) {
        await fresh(how);
        await tap(mic(page));
        await says(page, words);
        await typing(words);
      }
      await fresh({ kind: "silent" });
      await speak(v);
      await says(page, "We heard no words.");
      assert.equal(sounds, 0, "silence was sent");
      await typing("silence");
      for (const [sound, words] of [
        ["mute", "We heard no words."], ["down", "The AI does not answer right now."], ["gone", "We cannot reach our server."],
        [{ status: 429, contentType: "application/json", body: JSON.stringify({ error: "limit", again: Date.now() + 9 * 60_000 }) }, "Come back in about 9 minutes."],
        [{ status: 429, contentType: "application/json", body: '{"error":"busy"}' }, "The AI is busy."],
      ]) {
        await fresh({ how: "ok", sound });
        await speak(v);
        await says(page, words);
        await typing(words);
      }
      // A browser without a recorder has no such button, and nothing else is missing
      await page.addInitScript(() => { delete window.MediaRecorder; });
      await page.reload();
      await box(page).waitFor();
      await sleep(300);
      assert.equal(await mic(page).count(), 0);
    }, { ...on, sizes: [SIZES[0]] });

    await test("97f", "with the keyboard alone, and with names that a screen reader can say", async (v) => {
      const { page } = v;
      await open(v);
      const focused = () => page.evaluate(() => document.activeElement.id);
      await box(page).focus();
      for (let i = 0; i < 4 && (await focused()) !== "mic"; i++) await page.keyboard.press("Tab");
      assert.equal(await focused(), "mic");
      await page.keyboard.press("Enter");
      await says(page, "Listening. Tap Stop when you are done, or wait: it ends after 10 seconds.");
      assert.equal(await focused(), "mic", "the focus was lost");
      await button(page, "Stop").waitFor();
      await sleep(2500);
      await page.keyboard.press("Space");
      await says(page, `We heard: ${HEARD}. Is this right?`);
      assert.equal(await focused(), "mic");
      assert.equal(await button(page, "Speak").count(), 1);
    }, { ...on, sizes: [SIZES[1]] });

    await test("97g", "it fits 320 pixels in every state, in light and dark, without a serious accessibility fault, and is a small file", async (v) => {
      const { page, tap, size } = v;
      const look = async (what) => {
        for (const colorScheme of ["light", "dark"]) { await page.emulateMedia({ colorScheme }); await fine(v, `${what}, ${colorScheme}`); }
        const cut = await page.evaluate((wide) => [...document.querySelectorAll(".wishes :is(button, .mic p)")].filter((e) => e.checkVisibility()).flatMap((e) => {
          const { left, right, height } = e.getBoundingClientRect();
          return left < -1 || right > wide + 1 || (e.tagName === "BUTTON" && (height < 44 || e.scrollWidth > e.clientWidth + 1)) ? [`${e.textContent.slice(0, 20)} ${left} ${right} ${height}`] : [];
        }), size.width);
        assert.deepEqual(cut, [], what);
      };
      await open(v, { sound: "slow" });
      await look("before");
      await tap(mic(page));
      await says(page, "Listening.");
      await look("listening");
      await sleep(2500); // enough beeps, also on a fast machine
      await tap(mic(page));
      await says(page, "One moment");
      await look("a moment");
      await status(page).filter({ hasText: "Is this right?" }).waitFor({ timeout: 20_000 });
      await look("the words");
      const own = readdirSync(path.join(SPOKEN.folder, "assets")).filter((f) => /^mic-/.test(f)).reduce((sum, f) => sum + gzipSync(readFileSync(path.join(SPOKEN.folder, "assets", f))).length, 0);
      console.log(`    the microphone's own files: ${own} bytes packed`);
      assert(own > 500 && own < 4000, String(own));
    }, { ...on, sizes: [{ width: 320, height: 640 }, SIZES[1]] });
  } finally {
    end(models);
    for (const { server } of [TYPED, SPOKEN]) if (server) end(server);
  }
};
