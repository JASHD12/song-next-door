// "Full songs by artists" on Home: a shelf that goes on to the side. A tap on a cover plays its song, and those after it follow.
import { FlatList, Pressable, View } from "react-native";
import { useApp, useWatch } from "../app-context.tsx";
import type { ArtistSong } from "../contracts.ts";
import { Icon } from "../parts/icon.tsx";
import { wallsOf } from "../parts/paint.ts";
import { useOnce } from "../parts/taps.ts";
import { PAD, PRESSED, ROUND, useGrow } from "../parts/theme.ts";
import { Body, Heading, Quiet } from "../parts/words.tsx";
import { PLAYER, WORDS } from "../texts.ts";
import { keyOf, Picture, tapSong, useDoor, usePart } from "./parts.tsx";

/** Width of a house. With large letters it is wider, or the words of a title would break */
const WIDE = 148;

export function ArtistShelf() {
  const { artists, player: { on } } = useApp();
  useWatch(artists);
  if (!on || !artists.songs.length) return null;
  return (
    <View>
      <Heading level={2} style={{ paddingHorizontal: PAD, paddingTop: 28, paddingBottom: 12 }}>{PLAYER.shelf}</Heading>
      <FlatList
        horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: PAD }} initialNumToRender={4} data={artists.songs} keyExtractor={({ id }) => id}
        ItemSeparatorComponent={Between} renderItem={({ item }) => <House song={item} />}
      />
    </View>
  );
}

const Between = () => <View style={{ width: 12 }} />;

function House({ song }: { song: ArtistSong }) {
  const { artists, player, songs } = useApp();
  const once = useOnce();
  const wide = WIDE * Math.min(useGrow(), 1.5);
  const { title } = song;
  const key = keyOf(song);
  const cover = artists.cover(song);
  const artist = [song.artists.join(", "), song.explicit && WORDS.explicit].filter(Boolean).join(" · ");
  const [wall = 0] = wallsOf([key], songs.lib);
  const { ground, mark } = useDoor();
  // Only what concerns this house, so that the others are not drawn again when it begins to play
  const here = usePart(player, () => (player.now?.key !== key ? "" : player.now.playing ? "plays" : "waits"));
  const waiting = usePart(player, () => player.now?.key === key && player.now.waiting);
  const name = PLAYER.by(title, artist);
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={here === "plays" ? PLAYER.pauseThis(name) : PLAYER.playThis(name)} accessibilityState={{ selected: here !== "", busy: waiting }}
      onPress={() => once(key, () => tapSong(player, artists.songs.map(keyOf), key))}
      style={({ pressed }) => ({ width: wide, gap: 2, opacity: pressed ? PRESSED : 1 })}
    >
      <View>
        <Picture title={title} cover={cover} wall={wall} size={wide} style={{ borderRadius: ROUND }} />
        <View style={{ position: "absolute", right: 8, bottom: 8, width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: ground }}><Icon name={here === "plays" ? "pause" : "play"} size={20} colour={mark} /></View>
      </View>
      <Body style={{ marginTop: 6, fontSize: 15.5, lineHeight: 20, fontWeight: "600" }}>{title}</Body>
      <Quiet>{artist}</Quiet>
    </Pressable>
  );
}
