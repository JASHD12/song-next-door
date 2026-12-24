// Runs in the browser before the app. The website, Apple and the phone around the app are played from here, so that no call leaves the machine.
// Every value, sound and picture is made up. What is asked for stands in the browser's storage as `look`: {dark, text, clips, offline, old, library}.
(() => {
  const look = (globalThis.look = { dark: undefined, text: 1, clips: true, offline: false, old: false, library: "few", ...JSON.parse(localStorage.getItem("look") ?? "{}"), /** What would have left the machine, and the votes */ out: [], votes: [] });

  // ---- The phone: a clock in the colour that the page asks for, the line at the foot, and what would have opened
  const layer = Object.assign(document.createElement("div"), { innerHTML: '<div class="bar"><b>12:30</b><i></i></div><div class="foot"></div><p role="status"></p>' });
  layer.id = "look";
  document.addEventListener("DOMContentLoaded", () => document.body.append(layer));
  look.bar = (style) => { layer.dataset.bar = style; };
  let timer;
  look.say = (words) => {
    look.out.push(words);
    const line = layer.querySelector("p");
    line.textContent = words;
    clearTimeout(timer);
    timer = setTimeout(() => { line.textContent = ""; }, 2500);
  };

  // ---- Pictures and sounds of our own
  const COLOURS = ["#ffb3c6", "#ff9b55", "#bddb82", "#6bb8ea", "#5ecaa8", "#cbb0f2", "#ffc31f"];
  /** A street at some time of the day, another one for every song */
  function picture(id) {
    const at = (n) => Math.floor(id / 7 ** n) % 7;
    const night = at(4) > 3;
    const house = (n, x) => {
      const [wall, high] = [COLOURS[(at(n) + n) % 7], 26 + 5 * at(n + 1)];
      const light = night ? "#ffc31f" : "#14204a";
      return `<path d="M${x} 100V${100 - high}l17-12 17 12V100z" fill="${wall}"/><path d="M${x + 7} ${106 - high}h8v9h-8zM${x + 19} ${106 - high}h8v9h-8zM${x + 12} 100V84h10v16z" fill="${light}"/>`;
    };
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path fill="${night ? "#14204a" : COLOURS[(at(0) + 3) % 7]}" d="M0 0h100v100H0z"/><circle cx="${20 + 9 * at(1)}" cy="${18 + 2 * at(2)}" r="${8 + at(3)}" fill="${night ? "#fff6e6" : "#ffffff"}"/>${house(0, -2)}${house(1, 33)}${house(2, 68)}</svg>`;
  }
  /** A quiet tune as a WAV file: so many seconds, another one for every number */
  function tune(number, seconds) {
    const rate = 8000;
    const data = new DataView(new ArrayBuffer(44 + rate * seconds));
    [..."RIFF    WAVEfmt "].forEach((letter, i) => data.setUint8(i, letter.charCodeAt(0)));
    data.setUint32(4, 36 + rate * seconds, true); data.setUint32(16, 16, true); data.setUint16(20, 1, true); data.setUint16(22, 1, true);
    data.setUint32(24, rate, true); data.setUint32(28, rate, true); data.setUint16(32, 1, true); data.setUint16(34, 8, true);
    [..."data"].forEach((letter, i) => data.setUint8(36 + i, letter.charCodeAt(0)));
    data.setUint32(40, rate * seconds, true);
    for (let i = 0; i < rate * seconds; i++) {
      const beat = Math.floor((i / rate) * 2);
      const note = 220 * 2 ** ([0, 4, 7, 12, 9, 7, 4, 2][(beat * 3 + number) % 8] / 12);
      data.setUint8(44 + i, 128 + 40 * Math.sin((2 * Math.PI * note * i) / rate) * (1 - ((i / rate) * 2 - beat)));
    }
    return URL.createObjectURL(new Blob([data], { type: "audio/wav" }));
  }
  /** Not every browser can play .m4a */
  const m4a = document.createElement("audio").canPlayType('audio/mp4; codecs="mp4a.40.2"') !== "";
  const number = (address) => Number(/(\d+)\D*(?:\/[^/]*)?$/.exec(address)?.[1] ?? 0);
  const sounds = new Map();
  const sound = (address, seconds) => sounds.get(address) ?? (sounds.set(address, tune(number(address), seconds)), sounds.get(address));

  /** Where a picture or a sound really comes from */
  function source(address) {
    const url = new URL(address, location.href);
    if (url.hostname.endsWith(".mzstatic.com")) return look.offline ? "data:," : `data:image/svg+xml,${encodeURIComponent(picture(number(url.pathname.replace(/\/[^/]*$/, ""))))}`;
    if (url.hostname.endsWith(".itunes.apple.com")) return look.offline ? "data:," : sound(url.pathname, 30);
    if (url.pathname.endsWith(".m4a") && !m4a) return sound(url.pathname, 20);
    return address;
  }
  const attribute = Element.prototype.setAttribute;
  Element.prototype.setAttribute = function (name, value) { attribute.call(this, name, name === "src" && this.matches("img, audio") ? source(value) : value); };
  for (const kind of [HTMLImageElement, HTMLMediaElement]) {
    const was = Object.getOwnPropertyDescriptor(kind.prototype, "src");
    Object.defineProperty(kind.prototype, "src", { ...was, set(value) { was.set.call(this, source(value)); } });
  }
  /** Begins only when it is loaded. In a browser Expo says "playing" and then "loaded, and it does not play", which no phone does, and the app takes that for an interruption */
  globalThis.Audio = function (address) {
    const audio = Object.assign(document.createElement("audio"), { preload: "auto", ...(address && { src: address }) });
    const { play, pause } = HTMLMediaElement.prototype;
    let turn = 0;
    audio.play = () => {
      if (audio.readyState > 1 || audio.error) return play.call(audio);
      const mine = ++turn;
      return new Promise((done, fail) => audio.addEventListener("loadeddata", () => { if (mine === turn) play.call(audio).then(done, fail); }, { once: true }));
    };
    audio.pause = () => { turn++; pause.call(audio); };
    return audio;
  };

  // ---- The website and Apple
  const track = (id) => ({
    wrapperType: "track", kind: "song", trackId: id, artistName: "Test Singer", trackName: `Test Song ${id}`, trackViewUrl: `https://music.apple.com/in/album/test-song/2?i=${id}&uo=4`,
    previewUrl: `https://audio-ssl.itunes.apple.com/itunes-assets/test/${id}.m4a`, artworkUrl100: `https://is1-ssl.mzstatic.com/image/thumb/Music/test/${id}/100x100bb.jpg`,
  });
  /** A pretend chart. Its songs and people do not exist */
  const CHART = [
    ["Khidki Khuli", "Asmi Test, Rohan Sample", "Gali No. 6 (Original Motion Picture Soundtrack)", "Bollywood"], ["Veedhi Vilakku", "Nila Sample", "Veedhi Vilakku - Single", "Tamil"],
    ["Pehli Dastak", "Rohan Sample", "Pehli Dastak - Single", "Bollywood"], ["Buhe Baariyan Khol", "Jeet Example", "Buhe Baariyan Khol - Single", "Punjabi"],
    ["Rangula Illu", "Sahiti Test", "Rangula Illu (From \"Pakkinti Paata\")", "Telugu"], ["Chhat Pe Chaand", "Asmi Test", "Gali No. 6 (Original Motion Picture Soundtrack)", "Bollywood"],
    ["Ayalathe Paattu", "Devika Sample", "Ayalathe Paattu - Single", "Malayalam"], ["Next Door", "Tara Example", "Next Door - EP", "Pop"],
    ["Padosan Ki Dhun", "Rohan Sample & Asmi Test", "Padosan Ki Dhun - Single", "Bollywood"], ["Vannakkili Veedu", "Nila Sample", "Ettaavathu Theru (Original Motion Picture Soundtrack)", "Tamil"],
  ].map(([title, credit, album, genre], i) => ({ id: 9900000001 + i, title, credit, album, year: 2026, genre, explicit: false }));

  const json = (value) => new Response(JSON.stringify(value), { headers: { "content-type": "application/json" } });
  const real = globalThis.fetch;
  globalThis.fetch = async (address, how) => {
    const url = new URL(address instanceof Request ? address.url : address, location.href);
    // What the stand-ins fetch for themselves lies on the phone: the database
    if (look.offline && !url.pathname.startsWith("/look/")) throw new TypeError("Failed to fetch");
    if (url.hostname === "itunes.apple.com" && url.pathname === "/lookup") {
      await new Promise((done) => setTimeout(done, 250));
      const results = (url.searchParams.get("id") ?? "").split(",").filter(Boolean).map((id) => track(Number(id)));
      return json({ resultCount: results.length, results });
    }
    if (url.hostname !== "site.invalid" && url.origin !== location.origin) { look.out.push(url.href); throw new TypeError("Failed to fetch"); }
    if (url.pathname === "/app.json") return json({ clips: { android: look.clips, ios: look.clips }, oldest: look.old ? { android: 99, ios: 99 } : { android: 1, ios: 1 } });
    if (url.pathname === "/api/new") return json({ songs: CHART });
    if (url.pathname === "/api/event" || url.pathname === "/api/play") { look.votes.push(JSON.parse(how?.body ?? "{}")); return new Response(null, { status: 204 }); }
    return real(url.pathname + url.search, how);
  };
  globalThis.open = (address) => { look.say(`Opens on a phone: ${address}`); return null; };
})();
