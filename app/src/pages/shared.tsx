// What a friend sees who opens the link to a list. The link is the parameter `list`: links.ts brings it here. It comes from outside, so
// readLink checks all of it, its name is only ever shown as text, and its songs are those that this app has itself.
import { router, useLocalSearchParams } from "expo-router";
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AccessibilityInfo, FlatList, View } from "react-native";
import { useApp, useWatch } from "../app-context.tsx";
import type { Kept } from "../contracts.ts";
import { openSearch, openSong } from "../go.ts";
import { Board } from "../parts/board.tsx";
import { Button } from "../parts/button.tsx";
import { wallsOf } from "../parts/paint.ts";
import { SongRow } from "../parts/row.tsx";
import { Screen, useEdges } from "../parts/screen.tsx";
import { PAD, useTheme } from "../parts/theme.ts";
import { Doorway, Tile } from "../parts/tile.tsx";
import { Body } from "../parts/words.tsx";
import { keepList } from "../share-list.tsx";
import { COLOURS, factsOf, readLink, shortFacts } from "../shared.ts";
import { SHARE, WORDS } from "../texts.ts";

export function SharedPage() {
  const { list: text } = useLocalSearchParams<{ list?: string | string[] }>();
  const link = String(text ?? "");
  const list = useMemo(() => readLink(link), [link]);
  // Another link can come while this page is open. Then it is another list, with nothing kept yet
  if (list) return <TheList key={link} name={list.name || SHARE.nameless} ids={list.songs.map(({ id }) => id)} charts={list.charts ?? []} />;
  return <Screen title={SHARE.broken} back><WayOn text={SHARE.askAgain} /></Screen>;
}

/** Friendly words and a way on, where there is no song */
const WayOn = ({ text }: { text: string }) => (
  <View style={{ paddingHorizontal: 2 * PAD, paddingVertical: PAD, gap: PAD, alignItems: "center" }}>
    <Doorway />
    <Body style={{ textAlign: "center" }}>{text}</Body>
    <Button kind="yellow" label={SHARE.find} onPress={openSearch} />
  </View>
);

function TheList({ name, ids, charts }: { name: string; ids: number[]; charts: string[] }) {
  const { songs, store } = useApp();
  useWatch(songs);
  const { lib } = songs;
  const theme = useTheme();
  const edges = useEdges();
  const wall = (ids[0] ?? 0) % COLOURS;

  // Songs that we do not know may be of the chart, and those come a moment after the others, in pieces. Whatever comes later than that stays
  // out: nothing moves in a list that somebody reads
  const [known, setKnown] = useState<number[]>();
  const open = lib !== null;
  useEffect(() => {
    if (!open) return;
    let gone = false;
    const there = (id: number) => songs.rowOf(`a:${id}`) !== undefined;
    const late = ids.filter((id) => !there(id));
    void Promise.all(late.map((id) => songs.wait(id, charts).catch(() => undefined))).then(() => { if (!gone) setKnown(ids.filter(there)); });
    return () => { gone = true; };
  }, [ids.join(), open, songs]);

  // Rows change with a newer song list
  const list = useMemo(() => {
    if (!lib || !known) return undefined;
    const rows = [...new Set(known.flatMap((id) => songs.rowOf(`a:${id}`) ?? []))]; // a song can stand there under its old and its new number
    const walls = wallsOf(rows, lib);
    return rows.map((row, i) => ({ song: songs.kept(row), facts: shortFacts(factsOf(lib, row)), wall: walls[i] ?? 0 }));
  }, [known, lib, songs]);
  const missing = ids.length - (known?.length ?? 0);

  const [state, setState] = useState<"new" | "busy" | "failed" | number>("new");
  const busy = useRef(false);
  const keep = async (songsOf: Kept[]) => {
    if (busy.current) return; // two quick taps make one playlist
    busy.current = true;
    setState("busy");
    const kept = await keepList(store, name, songsOf).catch(() => "failed" as const);
    busy.current = false;
    setState(kept);
    AccessibilityInfo.announceForAccessibility(kept === "failed" ? SHARE.failed : SHARE.kept);
  };

  const draw = useCallback(({ item: { song, facts, wall: colour } }: { item: NonNullable<typeof list>[number] }) => (
    <SongRow song={song} facts={facts} wall={colour} onPress={() => openSong(song.key, "list")} />
  ), []);

  const white = { color: theme.onWall };
  let button: ReactNode = null;
  if (typeof state === "number") button = <Button kind="wall" wall={wall} icon="check" label={SHARE.toKept} onPress={() => router.push({ pathname: "/playlist/[id]", params: { id: state } })} />;
  else if (list?.length) button = <Button kind="yellow" wall={wall} icon="plus" busy={state === "busy"} label={SHARE.keep} onPress={() => void keep(list.map(({ song }) => song))} />;
  const head = (
    <Board title={name} wall={wall} picture={(size) => <Tile title={name} wall={wall} size={size} />} foot={button}>
      <Body style={white}>{SHARE.from}</Body>
      <Body accessibilityLiveRegion="polite" style={white}>{!list ? WORDS.loading : missing ? SHARE.some(WORDS.songs(list.length), missing) : WORDS.songs(list.length)}</Body>
      {state === "failed" && <Body style={[white, { fontWeight: "700" }]}>{SHARE.failed}</Body>}
    </Board>
  );

  return (
    <Screen title="" back head="wall" wall={wall} scroll={false}>
      <FlatList
        keyboardShouldPersistTaps="handled" data={list ?? []} keyExtractor={({ song }) => song.key} renderItem={draw} ListHeaderComponent={head} ListEmptyComponent={list && <WayOn text={SHARE.none} />}
        initialNumToRender={12} maxToRenderPerBatch={12} windowSize={9} contentContainerStyle={{ paddingBottom: edges.bottom + PAD }}
      />
    </Screen>
  );
}
