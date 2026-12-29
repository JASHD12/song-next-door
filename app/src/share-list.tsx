// A whole playlist for a friend. Its name and its songs stand in the link itself, behind the #, so nothing of it is ever sent to us.
// The website writes and reads the same links: site/src/list-link.ts.
import type { StyleProp, ViewStyle } from "react-native";
import { useApp } from "./app-context.tsx";
import type { Kept, Songs, Store } from "./contracts.ts";
import { Button } from "./parts/button.tsx";
import { PAD, useTheme } from "./parts/theme.ts";
import { Quiet } from "./parts/words.tsx";
import { open } from "./share.ts";
import { CHARTS, listLink, SHARES } from "./shared.ts";
import { SHARE, WORDS } from "./texts.ts";

/** The language whose chart may have this song. The library does not keep it, so for a song that is not in our list now it is the song's own language */
function chartOf({ key, language }: Kept, all: Songs): { chart?: string } {
  const row = all.rowOf(key);
  const chart = row !== undefined ? all.lib?.charts.get(row) : all.lib && CHARTS.has(language) ? language : undefined;
  return chart ? { chart } : {};
}

/** Which songs go into the link, and what the listener has to know about the others. "": all of them are in it */
export function inLink(songs: Kept[], all: Songs): { songs: { id: number; chart?: string }[]; without: string } {
  const listed = songs.filter(({ key }) => key.startsWith("a:"));
  const artists = songs.length - listed.length;
  const without = [artists > 0 && SHARE.artists(artists), listed.length > SHARES && SHARE.most(SHARES)].filter(Boolean).join(" ");
  return { songs: listed.slice(0, SHARES).map((song) => ({ id: Number(song.key.slice(2)), ...chartOf(song, all) })), without };
}

/**
 * "Share" for the foot of a wall: <ShareList name={…} songs={…} wall={…} style={FOOT} />. What is not in the link stands below the buttons,
 * before anybody taps. Nothing at all while the website has no address, or for a list without a song that the website has.
 */
export function ShareList({ name, songs = [], wall, style }: { name: string; songs?: Kept[] | undefined; wall: number; style?: StyleProp<ViewStyle> }) {
  const { site, songs: all } = useApp();
  const theme = useTheme();
  const link = inLink(songs, all);
  if (!site || !link.songs.length) return null;
  return (
    <>
      <Button
        kind="wall" wall={wall} icon="share" label={WORDS.share} says={SHARE.says(name)} hint={link.without || undefined} style={style}
        // No program can look behind the # for a preview, so the message says what the link is
        onPress={() => open(SHARE.message(name, link.songs.length, site + listLink({ name, songs: link.songs })))}
      />
      {link.without !== "" && <Quiet style={{ flexBasis: "100%", paddingHorizontal: PAD, paddingVertical: 8, color: theme.onWall }}>{link.without}</Quiet>}
    </>
  );
}

/** A new playlist with these songs, in their order. If there is one of this name already, a number stands behind it: "Night drive 2". Answers with its id */
export async function keepList(store: Store, name: string, songs: Kept[]): Promise<number> {
  const names = new Set((await store.playlists()).map((list) => list.name.toLowerCase()));
  let free = name;
  for (let n = 2; names.has(free.toLowerCase()); n++) free = `${name} ${n}`;
  return store.makePlaylist(free, songs);
}
