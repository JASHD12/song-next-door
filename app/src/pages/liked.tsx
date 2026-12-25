// "Liked songs", newest first.
import { useCallback } from "react";
import { useApp } from "../app-context.tsx";
import { Screen } from "../parts/screen.tsx";
import { ShareList } from "../share-list.tsx";
import { LIBRARY, WORDS } from "../texts.ts";
import { FOOT, mergeSongs, SavedSongs, useStored } from "./saved.tsx";

/** The wall of the liked songs, here and on the first page of the Library: a house keeps its colour when somebody enters it */
export const LIKED = 0;

export function LikedPage() {
  const { store } = useApp();
  const { answer } = useStored(useCallback(() => store.likes(), [store]), mergeSongs);
  return (
    <Screen title="" back head="wall" wall={LIKED} scroll={false}>
      <SavedSongs title={WORDS.likedSongs} wall={LIKED} icon="heart-full" songs={answer} from="list" order={LIBRARY.order} empty={LIBRARY.noLikes} play>
        <ShareList name={WORDS.likedSongs} songs={answer} wall={LIKED} style={FOOT} />
      </SavedSongs>
    </Screen>
  );
}
