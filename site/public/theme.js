// Every page loads this before it is drawn, so that nobody sees the wrong colours for a moment. Dark is the standard. Whoever has switched to
// "Light" gets it here from the record of mine.ts, which is only there after a yes. ?light comes from our own links to pages without a script.
(() => {
  let light = /[?&]light\b/.test(location.search);
  try {
    const mine = JSON.parse(localStorage.getItem("song-next-door"));
    light ||= mine.may === "yes" && mine.light === true;
  } catch { /* nothing is kept */ }
  if (!light) return;
  document.documentElement.classList.add("light");
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", "#fbf8f3");
})();
