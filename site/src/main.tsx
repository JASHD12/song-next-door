import { hydrate } from "preact";
import { App } from "./app.tsx";
import { Page } from "./page.ts";

// The page was drawn while the site was built. What it was drawn from stands in it, so that it can go on from there.
const [root, ready] = ["app", "ready"].map((id) => document.getElementById(id));
if (root && ready) {
  const page = new Page(JSON.parse(ready.textContent ?? ""));
  history.scrollRestoration = "manual"; // the page itself knows where to look after Back
  addEventListener("popstate", () => page.step());
  hydrate(<App page={page} />, root);
  void page.load();
}
