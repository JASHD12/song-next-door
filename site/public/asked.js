// Only the start page loads this, before it is drawn. If its address asks for something else (/?song=…, see address.ts), what the build has drawn
// is the wrong page. So all but the name of the site stays out of sight (style.css) until our script has run, or could not be loaded.
if (/[?&](song|language|singer|film|find|best|chart|my)=[^&]/.test(location.search)) {
  document.documentElement.classList.add("asked");
  addEventListener("DOMContentLoaded", () => document.documentElement.classList.remove("asked"));
}
