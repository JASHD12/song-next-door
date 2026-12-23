import { render } from "preact";
import { LINE, NAME } from "./settings.ts";

// NEXT (steps 2 to 4): the page. See HANDOVER.md.
function App() {
  return (
    <main>
      <h1>{NAME}</h1>
      <p>{LINE}</p>
    </main>
  );
}

const root = document.getElementById("app");
if (root) render(<App />, root);
