// A pretend Apple for browser tests. Tests must never call the real one: it allows only about 20 calls a minute.
// The fields and their names are those of a real answer (checked on 23 December 2026). All values are made up.

/** One second of silence as a WAV file, so that a clip can really start, pause and end. */
function silence() {
  const rate = 8000;
  const wav = Buffer.alloc(44 + rate, 128);
  wav.write("RIFF", 0); wav.writeUInt32LE(36 + rate, 4); wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(rate, 24); wav.writeUInt32LE(rate, 28); wav.writeUInt16LE(1, 32); wav.writeUInt16LE(8, 34);
  wav.write("data", 36); wav.writeUInt32LE(rate, 40);
  return wav;
}
const COVER = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect width="100" height="100" fill="#888"/></svg>');

const track = (id) => ({
  wrapperType: "track", kind: "song", artistId: 1, collectionId: 2, trackId: id,
  artistName: "Test Singer", collectionName: "Test Film (Original Motion Picture Soundtrack)", trackName: `Test Song ${id}`,
  trackViewUrl: `https://music.apple.com/in/album/test-song/2?i=${id}&uo=4`,
  previewUrl: `https://audio-ssl.itunes.apple.com/itunes-assets/test/${id}.m4a`,
  artworkUrl30: `https://is1-ssl.mzstatic.com/image/thumb/Music/test/${id}/30x30bb.jpg`,
  artworkUrl60: `https://is1-ssl.mzstatic.com/image/thumb/Music/test/${id}/60x60bb.jpg`,
  artworkUrl100: `https://is1-ssl.mzstatic.com/image/thumb/Music/test/${id}/100x100bb.jpg`,
  releaseDate: "2022-07-17T12:00:00Z", trackExplicitness: "notExplicit", trackTimeMillis: 268000,
  country: "IND", currency: "INR", primaryGenreName: "Bollywood", isStreamable: true,
});

/**
 * Answers every request to Apple from here. mode: "ok", "down" (no answer at all) or "busy" (Apple's 403 for too many calls).
 * Returns the list of calls, so that a test can count them. Any other outside address fails the test.
 */
async function fakeApple(context, base, mode = "ok") {
  const calls = [];
  const answer = async (route) => {
    const url = new URL(route.request().url());
    const known = url.hostname === "itunes.apple.com" || url.hostname.endsWith(".mzstatic.com") || url.hostname.endsWith(".itunes.apple.com");
    calls.push({ url: url.href, known });
    if (!known || mode === "down") return route.abort();
    if (mode === "busy") return route.fulfill({ status: 403, body: "" });
    const headers = { "access-control-allow-origin": "*" };
    if (url.pathname === "/lookup") {
      const results = (url.searchParams.get("id") ?? "").split(",").filter(Boolean).map((id) => track(Number(id)));
      return route.fulfill({ status: 200, headers, contentType: "text/javascript; charset=utf-8", body: JSON.stringify({ resultCount: results.length, results }) });
    }
    if (url.hostname.endsWith(".mzstatic.com")) return route.fulfill({ status: 200, headers, contentType: "image/svg+xml", body: COVER });
    return route.fulfill({ status: 200, headers, contentType: "audio/wav", body: silence() });
  };
  // A test may end while a cover is still on its way. Playwright has then let the request go itself, and there is nobody left to answer. Every other fault still counts.
  await context.route((url) => url.origin !== base, (route) => answer(route).catch((error) => { if (!/already handled|has been closed/.test(error.message)) throw error; }));
  return calls;
}

module.exports = { fakeApple };
