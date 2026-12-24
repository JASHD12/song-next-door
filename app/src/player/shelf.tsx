// "Full songs by artists" on Home: a street of houses that goes on to the side. A tap on a house plays its song, and those after it follow.
import { FlatList, Pressable, View } from "react-native";
import { useApp, useWatch } from "../app-context.tsx";
import type { ArtistSong } from "../contracts.ts";
import { Icon } from "../parts/icon.tsx";
import { wallsOf } from "../parts/paint.ts";
import { Sign } from "../parts/sign.tsx";
import { GAP, PAD, useTheme } from "../parts/theme.ts";
import { Body, Heading } from "../parts/words.tsx";
import { PLAYER } from "../texts.ts";
import { arch, keyOf, Picture, useDoor, usePlayer } from "./parts.tsx";

/** Width of a house */
const WIDE = 160;

export function ArtistShelf() {
  const { artists } = useApp();
  const { on } = usePlayer();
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
  const { artists, songs } = useApp();
  const theme = useTheme();
  const player = usePlayer();
  const { now } = player;
  const { title } = song;
  const key = keyOf(song);
  const cover = artists.cover(song);
  const artist = song.artists.join(", ");
  const [wall = 0] = wallsOf([key], songs.lib);
  const { ground, mark } = useDoor(wall);
  const here = now?.key === key ? now : null;
  const name = PLAYER.by(title, artist);
  const tap = () => {
    if (here) here.error ? player.retry() : player.toggle();
    else player.play(artists.songs.map(keyOf), key);
  };
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={here?.playing ? PLAYER.pauseThis(name) : PLAYER.playThis(name)} accessibilityState={{ selected: here !== null, busy: !!here?.waiting }} onPress={tap}
      style={({ pressed }) => ({ width: WIDE, flexGrow: 1, backgroundColor: pressed ? theme.foot(wall) : theme.wall(wall) })}
    >
      {cover ? <Picture title={title} cover={cover} wall={wall} size={WIDE} style={{ borderRadius: 0 }} /> : <View style={{ height: WIDE, padding: 12 }}><Sign title={title} width={WIDE - 24} room={1} colour={theme.onWall} /></View>}
      <View style={{ flexGrow: 1, flexDirection: "row", alignItems: "flex-end", gap: 8, paddingHorizontal: 12, paddingTop: 8 }}>
        <View style={{ flex: 1, alignSelf: "flex-start", paddingBottom: 10 }}>
          {cover !== "" && <Body style={{ color: theme.onWall, fontWeight: "700" }}>{title}</Body>}
          <Body style={{ color: theme.onWall, fontSize: 14, lineHeight: 19 }}>{artist}</Body>
        </View>
        <View style={[arch(38, 48), { alignItems: "center", justifyContent: "center", backgroundColor: ground }]}><Icon name={here?.playing ? "pause" : "play"} size={20} colour={mark} /></View>
      </View>
    </Pressable>
  );
}
