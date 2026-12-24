// The page of one mix: /mix?number=1. Its thirty songs are worked out when it is opened, from the lists of next songs of the likes that it
// comes from. Then they stay as they are: nothing changes under the listener's hands, not even at four in the morning.
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, FlatList, type ListRenderItemInfo, StyleSheet, View } from "react-native";
import { useApp, useWatch } from "../app-context.tsx";
import type { App, Kept, Store } from "../contracts.ts";
import { openSearch, openSong } from "../go.ts";
import { Button } from "../parts/button.tsx";
import { wallsOf } from "../parts/paint.ts";
import { SongRow } from "../parts/row.tsx";
import { Screen, useEdges } from "../parts/screen.tsx";
import { Sign } from "../parts/sign.tsx";
import { GAP, PAD, ROUND, TARGET, useTheme } from "../parts/theme.ts";
import { Body, Quiet } from "../parts/words.tsx";
import { keepList } from "../share-list.tsx";
import { factsOf, MIX_LIKES, type Mix, mixReason, mixSongs, shortFacts } from "../shared.ts";
import { MIXES, WORDS } from "../texts.ts";
import { Mixes, wallOf } from "./shelf.tsx";
import { type Today, useMixes } from "./today.ts";

/** How high the name may be, as a part of the width of its wall */
const ROOM = 0.24;

interface Line { song: Kept; facts: string[]; why: string; wall: number }
interface Made { mix: Mix; day: string; lines: Line[] }

export function MixPage() {
  const { number } = useLocalSearchParams<{ number?: string | string[] }>();
  return <TheMix key={String(number)} number={Number(number)} />;
}

function TheMix({ number }: { number: number }) {
  const app = useApp();
  const { songs } = app;
  useWatch(songs);
  const { likes, today } = useMixes();
  const mix = today?.mixes.find((one) => one.number === number);
  const [made, setMade] = useState<Made | null>(null);

  useEffect(() => {
    if (made || !today || !mix) return undefined;
    let gone = false;
    void make(app, today, mix).then((found) => { if (!gone && found) setMade(found); });
    return () => { gone = true; };
  }, [app, made, mix, today]);

  if (made) return <Opened {...made} others={today?.mixes.filter((one) => one.number !== number)} />;
  if (mix) return <Opened mix={mix} day={today?.day ?? ""} />;
  const few = likes !== undefined && likes < MIX_LIKES;
  if (!few && !today) return <Screen title="" back head="wall" wall={wallOf(number || 1)}><Body accessibilityLiveRegion="polite" style={styles.words}>{WORDS.loading}</Body></Screen>;
  const none = !few && !!today?.mixes.length;
  return (
    <Screen title={none ? MIXES.none : MIXES.title} back head="yellow">
      <View style={styles.nothing}>
        <Body>{none ? MIXES.noneMore : MIXES.soon(Math.max(1, MIX_LIKES - (likes ?? 0)))}</Body>
        {!none && <Button kind="yellow" icon="search" label={MIXES.find} onPress={openSearch} />}
      </View>
      {none && <Mixes title={MIXES.title} mixes={today?.mixes} />}
    </Screen>
  );
}

/** The songs, as they will stay. null: a newer list of songs came meanwhile, and its mixes are on their way */
async function make({ songs, store }: App, { lib, day }: Today, mix: Mix): Promise<Made | null> {
  const [skips] = await Promise.all([store.skips(), songs.next(mix.seeds)]); // without a connection there are stand-ins
  if (songs.lib !== lib) return null;
  const found = mixSongs(lib, mix, skips.flatMap((key) => songs.rowOf(key) ?? []));
  const walls = wallsOf(found.map(({ row }) => row), lib);
  return { mix, day, lines: found.map((one, i) => ({ song: songs.kept(one.row), facts: shortFacts(factsOf(lib, one.row)), why: mixReason(lib, one), wall: walls[i] ?? 0 })) };
}

/** Without lines: they are still being mixed */
function Opened({ mix: { number, title, about }, day, lines, others }: { mix: Mix; day: string; lines?: Line[] | undefined; others?: Mix[] | undefined }) {
  const theme = useTheme();
  const edges = useEdges();
  const wall = wallOf(number);
  const white = { color: theme.onWall };
  const head = (
    <>
      <View style={{ backgroundColor: theme.wall(wall), gap: GAP }}>
        <View style={styles.front}>
          <Sign title={title} room={ROOM} colour={theme.onWall} />
          <Body style={white}>{about}</Body>
          <Body accessibilityLiveRegion="polite" style={[white, styles.count]}>{lines ? MIXES.count(lines.length) : MIXES.mixing}</Body>
        </View>
        <Keep name={MIXES.named(title, dateOf(day))} lines={lines} wall={wall} />
      </View>
      {!lines && <Waiting />}
    </>
  );
  return (
    <Screen title="" back head="wall" wall={wall} scroll={false}>
      <FlatList
        testID="songs" data={lines ?? []} keyExtractor={({ song }) => song.key} renderItem={draw} ListHeaderComponent={head}
        ListFooterComponent={lines ? <View style={styles.foot}><Quiet style={styles.words}>{MIXES.tomorrow}</Quiet>{others && <Mixes title={MIXES.others} mixes={others} />}</View> : undefined}
        initialNumToRender={10} maxToRenderPerBatch={10} windowSize={9} contentContainerStyle={{ paddingBottom: edges.bottom + PAD }}
      />
    </Screen>
  );
}

const draw = ({ item: { song, facts, why, wall } }: ListRenderItemInfo<Line>) => <SongRow song={song} facts={facts} why={why} wall={wall} onPress={() => openSong(song.key, "list")} />;

/** 2026-12-24 as "24 December" */
function dateOf(day: string): string {
  const [year = 0, month = 1, date = 1] = day.split("-").map(Number);
  return new Date(year, month - 1, date, 12).toLocaleDateString("en-IN", { day: "numeric", month: "long" });
}

/** "Keep as a playlist", and once there is one, the way to it. A second tap, today or on another visit to this page, makes no second playlist */
function Keep({ name, lines, wall }: { name: string; lines: Line[] | undefined; wall: number }) {
  const { store } = useApp();
  const { onWall } = useTheme();
  const { list, busy, failed, keep } = useKept(store, name);
  return (
    <>
      {list === undefined
        ? <Button kind="wall" wall={wall} icon="plus" busy={busy} disabled={!lines?.length} label={MIXES.keep} onPress={() => void keep(lines ?? [])} />
        : <Button kind="wall" wall={wall} icon="check" label={MIXES.toKept} onPress={() => router.navigate({ pathname: "/playlist/[id]", params: { id: String(list) } })} />}
      {failed && <Body style={[styles.words, styles.count, { color: onWall }]}>{MIXES.failed}</Body>}
    </>
  );
}

/** list: the number of the playlist that was made of the mix. It may have been made earlier today, renamed or deleted since */
function useKept(store: Store, name: string) {
  const [list, setList] = useState<number>();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const own = useRef<number>(undefined);
  const working = useRef(false);

  useEffect(() => {
    let turn = 0;
    const look = () => {
      if (working.current) return; // half a playlist is none yet
      const mine = ++turn;
      store.playlists().then((all) => {
        if (mine === turn && !working.current) setList((all.find(({ id }) => id === own.current) ?? all.find((one) => one.name === name))?.id);
      }, () => { /* the phone cannot read them */ });
    };
    const end = store.watch(look);
    look();
    return () => { turn = -1; end(); };
  }, [store, name]);

  const keep = async (lines: Line[]) => {
    if (working.current) return; // two quick taps make one playlist
    working.current = true;
    setBusy(true);
    setFailed(false);
    const id = await keepList(store, name, lines.map(({ song }) => song)).catch(() => undefined);
    working.current = false;
    own.current = id;
    setList(id);
    setBusy(false);
    setFailed(id === undefined);
    AccessibilityInfo.announceForAccessibility(id === undefined ? MIXES.failed : MIXES.kept);
  };
  return { list, busy, failed, keep };
}

/** Rows without songs, so that the page has its shape already. A screen reader passes over them */
function Waiting() {
  const { line, soft } = useTheme();
  return (
    <View aria-hidden>
      {[0.6, 0.45, 0.7, 0.5, 0.65, 0.4].map((part, i) => (
        <View key={i} style={[styles.row, { borderColor: line }]}>
          <View style={[styles.tile, { backgroundColor: soft }]} />
          <View style={styles.bars}>
            <View style={{ height: 14, width: `${part * 100}%`, backgroundColor: soft }} />
            <View style={{ height: 11, width: `${part * 70}%`, backgroundColor: soft }} />
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  words: { padding: PAD },
  nothing: { alignItems: "flex-start", gap: PAD, padding: PAD },
  front: { paddingHorizontal: PAD, paddingBottom: 12, gap: 6 },
  count: { fontWeight: "700" },
  foot: { gap: 4 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 78, paddingHorizontal: 12, borderBottomWidth: 1 },
  tile: { width: TARGET, height: TARGET, borderRadius: ROUND },
  bars: { flex: 1, gap: 8 },
});
