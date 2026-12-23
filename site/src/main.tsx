import { hydrate } from "preact";
import { App } from "./app.tsx";
import { Page } from "./page.ts";

const page = new Page();
history.scrollRestoration = "manual"; // Back shows five new cards, so the old place on the page means nothing
addEventListener("popstate", () => page.step());

const root = document.getElementById("app");
if (root) hydrate(<App page={page} />, root);
void page.load();
