import { hydrate } from "preact";
import { asked } from "./address.ts";
import { App } from "./app.tsx";
import { takeCode } from "./came.ts";
import { standing } from "./folder.ts";
import { ownPages } from "./later.tsx";
import { Page } from "./page.ts";

// The page was drawn while the site was built. What it was drawn from stands in it, so that it can go on from there.
const [root, ready] = ["app", "ready"].map((id) => document.getElementById(id));
if (root && ready) {
  takeCode(); // before anything else is loaded
  const page = new Page(JSON.parse(ready.textContent ?? ""));
  history.scrollRestoration = "manual"; // the page itself knows where to look after Back
  addEventListener("popstate", () => {
    takeCode(); // somebody may open such a link where this page is open already
    page.step();
  });
  // The browser is content when a part of a tile is in sight. The keyboard shall bring the whole of it. Not under a finger or mouse, which would then miss it.
  document.addEventListener("focusin", ({ target }) => {
    if (target instanceof Element && !target.matches(":active")) target.closest(".row > li, .languages li, .times ul > li")?.scrollIntoView({ block: "nearest", inline: "nearest" });
  });
  // The style sheet of a later file did not come. The builder's code would take its <link> for loaded, and the next try would show that file without its look.
  addEventListener("vite:preloadError", () => { for (const link of document.head.querySelectorAll<HTMLLinkElement>("link[rel=stylesheet]")) if (!link.sheet) link.remove(); });
  hydrate(<App page={page} />, root);
  void page.load();
  const what = asked(standing()); // the file of the visitor's own pages comes side by side with the songs
  if (what && ("my" in what || "shared" in what)) ownPages("my" in what ? what.my : "").catch(() => { /* the page itself asks again, and says so */ });
}
