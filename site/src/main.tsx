import { hydrate } from "preact";
import { asked } from "./address.ts";
import { App } from "./app.tsx";
import { standing } from "./folder.ts";
import { ownPages } from "./later.tsx";
import { Page } from "./page.ts";

// The page was drawn while the site was built. What it was drawn from stands in it, so that it can go on from there.
const [root, ready] = ["app", "ready"].map((id) => document.getElementById(id));
if (root && ready) {
  const page = new Page(JSON.parse(ready.textContent ?? ""));
  history.scrollRestoration = "manual"; // the page itself knows where to look after Back
  addEventListener("popstate", () => page.step());
  // A browser takes a tile at the edge of a row for seen when a little of it is. With the keys all of it comes into sight.
  addEventListener("focusin", ({ target }) => { if (target instanceof Element && target.matches("main li :focus-visible")) target.scrollIntoView({ block: "nearest", inline: "nearest" }); });
  hydrate(<App page={page} />, root);
  void page.load();
  const what = asked(standing()); // the file of the visitor's own pages comes side by side with the songs
  if (what && ("my" in what || "shared" in what)) ownPages().catch(() => { /* the page itself asks again, and says so */ });
}
