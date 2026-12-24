// "History": the songs whose page was opened, and the artist songs that were played. Newest first.
import { useCallback, useState } from "react";
import { AccessibilityInfo } from "react-native";
import { useApp } from "../app-context.tsx";
import { Button } from "../parts/button.tsx";
import { Screen } from "../parts/screen.tsx";
import { PAD, useTheme } from "../parts/theme.ts";
import { Body } from "../parts/words.tsx";
import { LIBRARY, WORDS } from "../texts.ts";
import { findsOf } from "./finds.ts";
import { FOOT, mergeSongs, SavedSongs, Sure, useStored } from "./saved.tsx";

/** The wall of the history, here and on the first page of the Library */
export const HISTORY = 3;

export function HistoryPage() {
  const app = useApp();
  const { store, visit } = app;
  const { onWall } = useTheme();
  const { answer } = useStored(useCallback(() => store.history(), [store]), mergeSongs);
  const [asking, ask] = useState(false);
  const [failed, setFailed] = useState(false);

  const clear = () => {
    ask(false);
    setFailed(false);
    store.clearHistory().then(() => {
      visit.forget(); // Home names the last song of the visit
      findsOf(app).forget();
    }, () => {
      setFailed(true);
      AccessibilityInfo.announceForAccessibilityWithOptions(LIBRARY.failed, { queue: true });
    });
  };

  return (
    <Screen title="" back head="wall" wall={HISTORY} scroll={false}>
      <SavedSongs title={WORDS.history} wall={HISTORY} songs={answer} from="list" order={LIBRARY.order} empty={LIBRARY.noHistory}>
        {answer && answer.length > 0 && <Button kind="wall" wall={HISTORY} icon="delete" label={LIBRARY.clearHistory} onPress={() => ask(true)} style={FOOT} />}
        {failed && <Body style={{ width: "100%", padding: PAD, color: onWall }}>{LIBRARY.failed}</Body>}
      </SavedSongs>
      {asking && <Sure title={LIBRARY.clearQuestion} text={LIBRARY.clearText} yes={LIBRARY.clearHistory} onYes={clear} onClose={() => ask(false)} />}
    </Screen>
  );
}
