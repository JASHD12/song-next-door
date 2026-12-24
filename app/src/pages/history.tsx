// "History": the songs whose page was opened, and the artist songs that were played. Newest first.
import { useCallback, useState } from "react";
import { useApp } from "../app-context.tsx";
import { Button } from "../parts/button.tsx";
import { Screen } from "../parts/screen.tsx";
import { LIBRARY, WORDS } from "../texts.ts";
import { FOOT, mergeSongs, SavedSongs, Sure, useStored } from "./saved.tsx";

/** The wall of the history, here and on the first page of the Library */
export const HISTORY = 3;

export function HistoryPage() {
  const { store, visit } = useApp();
  const { answer } = useStored(useCallback(() => store.history(), [store]), mergeSongs);
  const [asking, ask] = useState(false);

  const clear = () => {
    ask(false);
    void store.clearHistory();
    visit.forget(); // Home names the last song of the visit
  };

  return (
    <Screen title="" back head="wall" wall={HISTORY} scroll={false}>
      <SavedSongs title={WORDS.history} wall={HISTORY} songs={answer} from="list" order={LIBRARY.order} empty={LIBRARY.noHistory}>
        {answer && answer.length > 0 && <Button kind="wall" wall={HISTORY} icon="delete" label={LIBRARY.clearHistory} onPress={() => ask(true)} style={FOOT} />}
      </SavedSongs>
      {asking && <Sure title={LIBRARY.clearQuestion} text={LIBRARY.clearText} yes={LIBRARY.clearHistory} onYes={clear} onClose={() => ask(false)} />}
    </Screen>
  );
}
