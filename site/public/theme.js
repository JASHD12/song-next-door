// Every page loads this before it is drawn, so that nobody sees the wrong colours for a moment. Dark is the standard. Whoever has switched to
// "Light" gets it here from the record of mine.ts, which is only there after a yes. ?light comes from our own links to pages without a script.
// For the start page it also says who has been here before: they need no explanation, and "Where you stopped" gets its room before it comes.
(() => {
  let light = /[?&]light\b/.test(location.search);
  try {
    const mine = JSON.parse(localStorage.getItem("song-next-door"));
    if (mine.may === "yes") {
      light ||= mine.light === true;
      const { visit } = mine.going ?? {};
      if (mine.likes?.length || mine.lately?.length) document.documentElement.classList.add("returning");
      if (visit?.songs?.length && !visit.quiet && Date.now() - visit.at < 14 * 86400000) document.documentElement.classList.add("stopped");
    }
  } catch { /* nothing is kept */ }
  if (!light) return;
  document.documentElement.classList.add("light");
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", "#fbf8f3");
})();
