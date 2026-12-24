// The Library: liked songs and history as two houses, and the playlists on the street below them. The wheel leads to Settings.
import { router } from "expo-router";
import { useCallback, useState } from "react";
import { FlatList, Pressable, View } from "react-native";
import { useApp } from "../app-context.tsx";
import type { Playlist } from "../contracts.ts";
import { Button, IconButton } from "../parts/button.tsx";
import { Icon, type IconName } from "../parts/icon.tsx";
import { Screen, useEdges } from "../parts/screen.tsx";
import { Sign } from "../parts/sign.tsx";
import { GAP, PAD, useTheme } from "../parts/theme.ts";
import { Tile } from "../parts/tile.tsx";
import { Body, Heading, Quiet } from "../parts/words.tsx";
import { LIBRARY, PLAYLIST, WORDS } from "../texts.ts";
import { HISTORY } from "./history.tsx";
import { LIKED } from "./liked.tsx";
import { NumbersHouse } from "./numbers.tsx";
import { PlaylistName, wallOf } from "./playlist.tsx";
import { Nothing, useStored } from "./saved.tsx";

/** How high the name of a house may be, as a part of its width. The same as on the website's start view */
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
    <>
      <View style={{ flexDirection: "row", gap: GAP }}>
        <House title={WORDS.likedSongs} facts={answer.likes ? WORDS.songs(answer.likes) : LIBRARY.noSongs} wall={LIKED} icon="heart-full" onPress={() => router.navigate("/liked")} />
        <House title={WORDS.history} facts={LIBRARY.opened} wall={HISTORY} icon="history" onPress={() => router.navigate("/history")} />
      </View>
      <View style={{ marginTop: GAP }}><NumbersHouse /></View>
      {!answer.likes && !answer.playlists.length && <Nothing text={LIBRARY.empty} />}
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", columnGap: PAD, rowGap: 8, paddingHorizontal: PAD, paddingTop: PAD, paddingBottom: 8 }}>
        <Heading level={2}>{PLAYLIST.all}</Heading>
        <Button icon="plus" label={PLAYLIST.make} onPress={() => name(true)} />
      </View>
    </>
  );

  return (
    <Screen title={WORDS.library} scroll={false} right={<IconButton icon="settings" label={WORDS.settings} onPress={() => router.navigate("/settings")} />}>
      <FlatList
        data={answer?.playlists ?? []}
        keyExtractor={({ id }) => String(id)}
        renderItem={({ item }) => <Line playlist={item} />}
        ListHeaderComponent={head}
        ListEmptyComponent={answer && <Quiet style={{ paddingHorizontal: PAD }}>{PLAYLIST.none}</Quiet>}
        contentContainerStyle={{ paddingBottom: edges.bottom + PAD }}
      />
      {naming && <PlaylistName title={PLAYLIST.make} save={make} onClose={() => name(false)} />}
    </Screen>
  );
}

/** navigate, not push: a quick second tap opens nothing twice */
const open = (id: number) => router.navigate({ pathname: "/playlist/[id]", params: { id: String(id) } });

/** A wall with a painted name, as on the website's start view */
function House({ title, facts, wall, icon, onPress }: { title: string; facts: string; wall: number; icon: IconName; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={`${title}, ${facts}`} onPress={onPress}
      style={({ pressed }) => ({ flex: 1, minHeight: 136, justifyContent: "space-between", gap: 12, padding: 12, backgroundColor: pressed ? theme.foot(wall) : theme.wall(wall) })}
    >
      <Sign title={title} room={HOUSE} colour={theme.onWall} />
      <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 8 }}>
        <Quiet style={{ flex: 1, color: theme.onWall }}>{facts}</Quiet>
        <Icon name={icon} size={28} colour={theme.onWall} />
      </View>
    </Pressable>
  );
}

function Line({ playlist: { id, name, count } }: { playlist: Playlist }) {
  const theme = useTheme();
  const songs = count ? WORDS.songs(count) : LIBRARY.noSongs;
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={`${name}, ${songs}`} onPress={() => open(id)}
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 64, paddingHorizontal: PAD, paddingVertical: 8, borderBottomWidth: 1, borderColor: theme.line, backgroundColor: pressed ? theme.soft : "transparent" })}
    >
      <Tile title={name} wall={wallOf(id)} />
      <View style={{ flex: 1 }}>
        <Body style={{ fontWeight: "700" }}>{name}</Body>
        <Quiet>{songs}</Quiet>
      </View>
      <Icon name="go" size={20} colour={theme.quiet} />
    </Pressable>
  );
}
