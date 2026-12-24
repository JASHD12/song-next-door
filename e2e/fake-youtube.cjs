// A pretend YouTube for browser tests. Tests must never call the real one.
// The names, the order of the events and the error numbers are those of https://developers.google.com/youtube/iframe_api_reference
// (read on 24 December 2026). All videos are made up.

/** The pretend video of a song: 11 characters, as YouTube's are. */
const videoOf = (id) => `v${String(id).padStart(10, "0")}`;

/** Runs in the page in place of YouTube's script. A test steers it through window.tube: tube.end(), tube.at = 40. window.fail = 150: every video fails. */
function script(how) {
  class Player {
    constructor(place, { host, videoId, playerVars, events }) {
      this.events = events;
      this.at = 0;
      window.tube = this;
      window.tubes = (window.tubes ?? 0) + 1; // how many players there ever were
      window.played ??= []; // every video that began, in this order
      this.frame = document.createElement("iframe");
      this.frame.title = "YouTube video player";
      this.frame.allow = "autoplay; encrypted-media; picture-in-picture";
      // The real script tells YouTube the whole address of the page at this moment, also what stands behind the # (read on 24 December 2026)
      this.frame.src = `${host}/embed/${videoId}?${new URLSearchParams({ ...playerVars, enablejsapi: "1", forigin: location.href })}`;
      place.replaceWith(this.frame);
      if (how.silent) return; // the frame never answers
      this.frame.addEventListener("load", () => {
        if (this.gone) return;
        events.onReady?.({ target: this });
        this.begin(videoId);
      }, { once: true });
    }
    say(data) {
      if (this.gone) return;
      this.state = data;
      this.events.onStateChange?.({ target: this, data });
    }
    async begin(video) {
      this.video = video;
      this.at = 0;
      this.say(-1);
      await new Promise((done) => setTimeout(done, 30));
      if (this.gone || this.video !== video) return;
      const error = window.fail || how.errors?.[video];
      if (error) return this.events.onError?.({ target: this, data: error });
      if (how.blocked && !this.tapped) return this.events.onAutoplayBlocked?.({ target: this });
      this.start();
    }
    start() {
      this.say(3);
      this.say(1);
      window.played.push(this.video);
    }
    loadVideoById(video) { void this.begin(typeof video === "string" ? video : video.videoId); }
    seekTo(seconds) { this.at = seconds; }
    playVideo() {
      if (this.state === 2 && this.at) this.say(1); // it goes on where it was, which is no new beginning
      else this.start();
    }
    pauseVideo() { if (this.state === 1 || this.state === 3) this.say(2); }
    getPlayerState() { return this.state ?? -1; }
    getCurrentTime() { return this.at; }
    destroy() { this.gone = true; this.frame.remove(); }
    // For tests only
    tap() { this.tapped = true; this.start(); }
    end() { this.say(0); }
  }
  window.YT = { Player };
  window.onYouTubeIframeAPIReady?.();
}

/**
 * Answers every request to YouTube from here. how.down: YouTube cannot be reached. how.silent: the player never answers.
 * how.blocked: the browser wants a tap on the player first. how.errors: error numbers of single videos.
 * Returns the list of calls. A test may change `how` while it runs, for example to let YouTube come back.
 */
async function fakeYouTube(context, how = {}) {
  const calls = [];
  await context.route(/^https:\/\/www\.youtube(-nocookie)?\.com\//, async (route) => {
    const { href, pathname } = new URL(route.request().url());
    calls.push(href);
    if (how.down) return route.abort();
    if (pathname === "/iframe_api") return route.fulfill({ contentType: "text/javascript", body: `(${script})(${JSON.stringify(how)});` });
    if (pathname.startsWith("/embed/")) return route.fulfill({ contentType: "text/html", body: '<!doctype html><html lang="en"><title>Video</title><body style="margin:0;background:#234;color:#fff"><main><h1>A pretend video</h1></main>' });
    return route.fulfill({ status: 404, body: "" });
  });
  return calls;
}

module.exports = { fakeYouTube, videoOf };
