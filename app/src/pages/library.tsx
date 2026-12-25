// The library of the listener, "Your songs": the liked songs, the history, the numbers and the playlists. The wheel leads to Settings.
import { router } from "expo-router";
import { type ReactNode, useCallback, useState } from "react";
import { FlatList, Pressable, StyleSheet, View } from "react-native";
import { useApp } from "../app-context.tsx";
import type { Playlist } from "../contracts.ts";
import { Button, IconButton } from "../parts/button.tsx";
import { Icon } from "../parts/icon.tsx";
import { Screen, useEdges } from "../parts/screen.tsx";
import { Sign } from "../parts/sign.tsx";
import { BIG, GAP, PAD, PRESSED, useTheme, wallOf } from "../parts/theme.ts";
import { MarkTile, Tile } from "../parts/tile.tsx";
import { Body, Heading, Quiet } from "../parts/words.tsx";
import { LIBRARY, PLAYLIST, WORDS } from "../texts.ts";
import { HISTORY } from "./history.tsx";
import { LIKED } from "./liked.tsx";
import { NumbersHouse } from "./numbers.tsx";
import { PlaylistName, wallOf as colourOf } from "./playlist.tsx";
import { Nothing, useStored } from "./saved.tsx";

/** How high the name on the wall may be, as a part of its width */
const HOUSE = 0.38;

export function LibraryPage() {
  const { store } = useApp();
  const edges = useEdges();
  const { answer } = useStored(useCallback(async () => {
    const [likes, playlists] = [await store.likes(), await store.playlists()];
    return { likes: likes.length, playlists };
  }, [store]));
  const [naming, name] = useState(false);

  const make = async (given: string) => {
    const id = await store.makePlaylist(given);
    name(false);
    open(id);
  };

  const head = answer && (
    <View style={styles.head}>
      <Likes facts={answer.likes ? WORDS.songs(answer.likes) : LIBRARY.noSongs} />
      <Way title={WORDS.history} facts={LIBRARY.opened} picture={<MarkTile icon="history" wall={HISTORY} size={56} />} onPress={() => router.navigate("/history")} />
      <NumbersHouse />
      {!answer.likes && !answer.playlists.length && <Nothing text={LIBRARY.empty} />}
      <View style={styles.title}>
        <Heading level={2}>{PLAYLIST.all}</Heading>
        <Button icon="plus" label={PLAYLIST.make} onPress={() => name(true)} />
      </View>
    </View>
  );

  return (
    <Screen title={WORDS.library} scroll={false} right={<IconButton icon="settings" label={WORDS.settings} onPress={() => router.navigate("/settings")} />}>
      <FlatList
        data={answer?.playlists ?? []}
        keyExtractor={({ id }) => String(id)}
        renderItem={({ item }) => <Line playlist={item} />}
        ItemSeparatorComponent={Between}
        ListHeaderComponent={head}
        ListEmptyComponent={answer && <Quiet style={{ paddingHorizontal: PAD }}>{PLAYLIST.none}</Quiet>}
        contentContainerStyle={{ paddingBottom: edges.bottom + PAD }}
      />
      {naming && <PlaylistName title={PLAYLIST.make} save={make} onClose={() => name(false)} />}
    </Screen>
  );
}

const Between = () => <View style={styles.between} />;

/** navigate, not push: a quick second tap opens nothing twice */
const open = (id: number) => router.navigate({ pathname: "/playlist/[id]", params: { id: String(id) } });

/** The liked songs: a wall over the whole width, with a heart in place of a pattern */
function Likes({ facts }: { facts: string }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={`${WORDS.likedSongs}, ${facts}`} onPress={() => router.navigate("/liked")}
      style={({ pressed }) => [styles.likes, wallOf(theme, LIKED), pressed && { opacity: PRESSED }]}
    >
      <Icon name="heart-full" size={64} colour={theme.glow(LIKED)} />
      <View style={styles.words}>
        <Sign title={WORDS.likedSongs} room={HOUSE} colour={theme.onWall} />
        <Body style={{ color: theme.onWall }}>{facts}</Body>
      </View>
    </Pressable>
  );
}

/** A flat tile: a sign or a letter, its name and what is behind it */
function Way({ title, facts, picture, onPress }: { title: string; facts: string; picture: ReactNode; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${title}, ${facts}`} onPress={onPress} style={({ pressed }) => [styles.way, { backgroundColor: theme.card, opacity: pressed ? PRESSED : 1 }]}>
      {picture}
      <View style={styles.words}>
        <Body style={styles.name}>{title}</Body>
        <Quiet>{facts}</Quiet>
      </View>
      <Icon name="go" size={20} colour={theme.quiet} />
    </Pressable>
  );
}

function Line({ playlist: { id, name, count } }: { playlist: Playlist }) {
  return <Way title={name} facts={count ? WORDS.songs(count) : LIBRARY.noSongs} picture={<Tile title={name} wall={colourOf(id)} size={56} />} onPress={() => open(id)} />;
}

const styles = StyleSheet.create({
  head: { gap: GAP },
  likes: { minHeight: 112, flexDirection: "row", alignItems: "center", gap: PAD, marginHorizontal: PAD, padding: PAD, borderRadius: BIG },
  way: { minHeight: 64, flexDirection: "row", alignItems: "center", gap: 12, marginHorizontal: PAD, padding: 8, paddingRight: 12, borderRadius: 12 },
  words: { flex: 1, gap: 2 },
  name: { fontWeight: "600" },
  between: { height: GAP },
  title: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", columnGap: PAD, rowGap: 8, paddingHorizontal: PAD, paddingTop: 20, paddingBottom: 12 },
});
