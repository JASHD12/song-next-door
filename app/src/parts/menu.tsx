// The menu of a song, over the whole screen. What it does can be seen on its lines, so it stays open until the listener closes it.
import { useState } from "react";
import { AccessibilityInfo, StyleSheet, View } from "react-native";
import { useApp, useWatch } from "../app-context.tsx";
import type { Kept } from "../contracts.ts";
import { PANELS, WORDS } from "../texts.ts";
import { Playlists } from "./add.tsx";
import type { IconName } from "./icon.tsx";
import { Line } from "./line.tsx";
import { wallsOf } from "./paint.ts";
import { Panel } from "./panel.tsx";
import { useOnce } from "./taps.ts";
import { PAD } from "./theme.ts";
import { Body } from "./words.tsx";

export interface SongMenuProps {
  song: Kept;
  onClose: () => void;
  /** Lines of the page, such as "Remove from playlist". The menu closes, and then they do their work */
  extra?: { label: string; onPress: () => void; icon?: IconName | undefined }[] | undefined;
  /** The colour that it has on the page. Without one, the menu asks for it */
  wall?: number | undefined;
}

/** Like, "Add to playlist", Share, and for artist songs "Play next" and "Add to queue" */
export function SongMenu({ song, onClose, extra = [], wall }: SongMenuProps) {
  const { player, share, site, songs, store } = useApp();
  useWatch(store);
  const once = useOnce();
  /** The playlists take the place of the lines in the same panel. An iPhone does not open a second one while the first is closing */
  const [adding, setAdding] = useState(false);
  /** What was put into the queue from here */
  const [queued, setQueued] = useState<"next" | "queue" | null>(null);
  const { key, title, singers } = song;
  const colour = wall ?? wallsOf([song], songs.lib)[0];
  if (adding) return <Panel title={WORDS.addToPlaylist} wall={colour} onClose={onClose}><Playlists song={song} /></Panel>;

  const own = key.startsWith("o:");
  const liked = store.isLiked(key);
  const like = () => void (liked ? store.unlike(key) : store.like(song)).catch(() => { /* the heart goes on showing what is stored */ });
  const queue = (where: "next" | "queue") => () => once(where, () => {
    if (where === "next") player.playNext(key);
    else player.addToQueue(key);
    setQueued(where);
    AccessibilityInfo.announceForAccessibility(where === "next" ? PANELS.playsNext : PANELS.inQueue);
  });
  return (
    <Panel title={title} wall={colour} onClose={onClose}>
      {singers.length > 0 && <Body style={styles.by}>{singers.join(", ")}</Body>}
      <View>
        <Line icon={liked ? "heart-full" : "heart"} label={liked ? WORDS.liked : WORDS.like} says={liked ? PANELS.likedOf(title) : PANELS.likeOf(title)} selected={liked} onPress={() => once("like", like)} />
        <Line icon="plus" label={WORDS.addToPlaylist} says={PANELS.addOf(title)} onPress={() => setAdding(true)} />
        {own && player.on && (
          <>
            <Line icon={queued === "next" ? "check" : "next"} label={queued === "next" ? PANELS.playsNext : PANELS.playNext} onPress={queue("next")} />
            <Line icon={queued === "queue" ? "check" : "queue"} label={queued === "queue" ? PANELS.inQueue : PANELS.addToQueue} onPress={queue("queue")} />
          </>
        )}
        {/* Artist songs have no page on the website */}
        {!own && site !== "" && <Line icon="share" label={WORDS.share} says={PANELS.shareOf(title)} onPress={() => once("share", () => share(song))} />}
        {extra.map(({ label, onPress, icon = "go" }) => <Line key={label} icon={icon} label={label} onPress={() => { onClose(); onPress(); }} />)}
      </View>
    </Panel>
  );
}

const styles = StyleSheet.create({ by: { paddingHorizontal: PAD, paddingVertical: 12 } });
