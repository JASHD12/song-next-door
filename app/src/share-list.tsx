// A whole playlist for a friend. Its name and its songs stand in the link itself, behind the #, so nothing of it is ever sent to us.
// The website writes and reads the same links: site/src/list-link.ts.
import type { StyleProp, ViewStyle } from "react-native";
import { useApp } from "./app-context.tsx";
import type { Kept, Store } from "./contracts.ts";
import { Button } from "./parts/button.tsx";
import { PAD, useTheme } from "./parts/theme.ts";
import { Quiet } from "./parts/words.tsx";
import { open } from "./share.ts";
import { listLink, SHARES } from "./shared.ts";
import { SHARE, WORDS } from "./texts.ts";

/** Which songs go into the link, and what the listener has to know about the others. "": all of them are in it */
export function inLink(songs: Kept[]): { songs: { id: number }[]; without: string } {
  const listed = songs.filter(({ key }) => key.startsWith("a:"));
  const artists = songs.length - listed.length;
  const without = [artists > 0 && SHARE.artists(artists), listed.length > SHARES && SHARE.most(SHARES)].filter(Boolean).join(" ");
  return { songs: listed.slice(0, SHARES).map(({ key }) => ({ id: Number(key.slice(2)) })), without };
}

/**
 * "Share" for the foot of a wall: <ShareList name={…} songs={…} wall={…} style={FOOT} />. What is not in the link stands below the buttons,
 * before anybody taps. Nothing at all while the website has no address, or for a list without a song that the website has.
 */
export function ShareList({ name, songs = [], wall, style }: { name: string; songs?: Kept[] | undefined; wall: number; style?: StyleProp<ViewStyle> }) {
  const { site } = useApp();
  const theme = useTheme();
  const link = inLink(songs);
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
  const id = await store.makePlaylist(free);
  try {
    for (const song of songs) await store.addTo(id, song);
    return id;
  } catch (e) {
    await store.deletePlaylist(id).catch(() => {}); // the phone is full. Half a playlist would look like a whole one
    throw e;
  }
}
