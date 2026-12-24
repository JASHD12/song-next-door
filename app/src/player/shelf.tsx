// "Full songs by artists" on Home: a street of houses that goes on to the side. A tap on a house plays its song, and those after it follow.
import { FlatList, Pressable, View } from "react-native";
import { useApp, useWatch } from "../app-context.tsx";
import type { ArtistSong } from "../contracts.ts";
import { Icon } from "../parts/icon.tsx";
import { wallsOf } from "../parts/paint.ts";
import { Sign } from "../parts/sign.tsx";
import { useOnce } from "../parts/taps.ts";
import { GAP, PAD, useGrow, useTheme } from "../parts/theme.ts";
import { Body, Heading } from "../parts/words.tsx";
import { PLAYER, WORDS } from "../texts.ts";
import { arch, keyOf, Picture, tapSong, useDoor, usePart } from "./parts.tsx";

/** Width of a house. With large letters it is wider, or the words of a title would break */
const WIDE = 160;

export function ArtistShelf() {
  const { artists, player: { on } } = useApp();
  useWatch(artists);
  if (!on || !artists.songs.length) return null;
  return (
    <View>
      <Heading level={2} style={{ paddingHorizontal: PAD, paddingTop: 14, paddingBottom: 8 }}>{PLAYER.shelf}</Heading>
      <FlatList
        horizontal showsHorizontalScrollIndicator={false} initialNumToRender={4} data={artists.songs} keyExtractor={({ id }) => id}
        ItemSeparatorComponent={Between} renderItem={({ item }) => <House song={item} />}
      />
    </View>
  );
}

const Between = () => <View style={{ width: GAP }} />;

function House({ song }: { song: ArtistSong }) {
  const { artists, player, songs } = useApp();
  const theme = useTheme();
  const once = useOnce();
  const wide = WIDE * Math.min(useGrow(), 1.5);
  const { title } = song;
  const key = keyOf(song);
  const cover = artists.cover(song);
  const artist = [song.artists.join(", "), song.explicit && WORDS.explicit].filter(Boolean).join(" · ");
  const [wall = 0] = wallsOf([key], songs.lib);
  const { ground, mark } = useDoor(wall);
  // Only what concerns this house, so that the others are not drawn again when it begins to play
  const here = usePart(player, () => (player.now?.key !== key ? "" : player.now.playing ? "plays" : "waits"));
  const waiting = usePart(player, () => player.now?.key === key && player.now.waiting);
  const name = PLAYER.by(title, artist);
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={here === "plays" ? PLAYER.pauseThis(name) : PLAYER.playThis(name)} accessibilityState={{ selected: here !== "", busy: waiting }}
      onPress={() => once(key, () => tapSong(player, artists.songs.map(keyOf), key))}
      style={({ pressed }) => ({ width: wide, flexGrow: 1, backgroundColor: pressed ? theme.foot(wall) : theme.wall(wall) })}
    >
      {cover ? <Picture title={title} cover={cover} wall={wall} size={wide} style={{ borderRadius: 0 }} /> : <View style={{ height: wide, padding: 12 }}><Sign title={title} width={wide - 24} room={1} colour={theme.onWall} /></View>}
      <View style={{ flexGrow: 1, flexDirection: "row", alignItems: "flex-end", gap: 8, paddingHorizontal: 12, paddingTop: 8 }}>
        <View style={{ flex: 1, alignSelf: "flex-start", paddingBottom: 10 }}>
          {cover !== "" && <Body style={{ color: theme.onWall, fontWeight: "700" }}>{title}</Body>}
          <Body style={{ color: theme.onWall, fontSize: 14, lineHeight: 19 }}>{artist}</Body>
        </View>
        <View style={[arch(38, 48), { alignItems: "center", justifyContent: "center", backgroundColor: ground }]}><Icon name={here === "plays" ? "pause" : "play"} size={20} colour={mark} /></View>
      </View>
    </Pressable>
  );
}
