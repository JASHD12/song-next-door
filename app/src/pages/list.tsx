// The songs of a singer, a film, a language or a decade, best known first, and of the chart:
// /list?singer=…, /list?film=…&of=…, /list?language=…, /list?best=hi-1990, /list?chart=india
import { useLocalSearchParams } from "expo-router";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FlatList, StyleSheet, View } from "react-native";
import { useApp, useWatch } from "../app-context.tsx";
import { chartNote, useChart } from "../find/chart.tsx";
import { DecadeRow, decadeIn } from "../find/decades.tsx";
import { Related } from "../find/related.tsx";
import { openSearch, openSong } from "../go.ts";
import { Board } from "../parts/board.tsx";
import { Button } from "../parts/button.tsx";
import { wallsOf } from "../parts/paint.ts";
import { SongRow } from "../parts/row.tsx";
import { Screen } from "../parts/screen.tsx";
import { PAD, useTheme } from "../parts/theme.ts";
import { artOf, Tile } from "../parts/tile.tsx";
import { Body } from "../parts/words.tsx";
import { factsOf, type Library, listOf, shortFacts } from "../shared.ts";
import { FIND, LIST, WORDS } from "../texts.ts";

/** What stands in the address under this name. Of several the first one, "" for none */
const one = (value: string | string[] | undefined): string => (Array.isArray(value) ? value[0] : value) ?? "";

/** The end of a list with fewer songs is on the screen, or nearly */
const SHORT = 10;

export function ListPage() {
  const { songs } = useApp();
  useWatch(songs);
  const { lib } = songs;
  const theme = useTheme();
  const params = useLocalSearchParams();
  const [language, singer, film, of] = [one(params["language"]), one(params["singer"]), one(params["film"]), Number(one(params["of"])) || 0];
  const [best, onChart] = [one(params["best"]), one(params["chart"]) === "india"];
  const decade = useMemo(() => (language ? null : decadeIn(best)), [language, best]);
  const chart = useChart(onChart);

  /** Goes up when songs of the chart come */
  const count = lib?.shop.songs.length ?? 0;
  const list = useMemo(() => {
    if (!lib) return null;
    return listOf(lib, language ? { language } : singer ? { singer } : decade ? { best: decade } : onChart ? { chart: true } : { film, of }, chart.rows);
  }, [lib, count, language, singer, film, of, decade, onChart, chart.rows]);

  // A song of the chart may bring this list, and it comes late. Until then nobody reads that we do not have it.
  const missing = !!lib && !list;
  const [waited, setWaited] = useState(false);
  useEffect(() => {
    if (!missing) return;
    let here = true;
    setWaited(false);
    void songs.wait(of).then(() => { if (here) setWaited(true); });
    return () => { here = false; };
  }, [songs, missing, language, singer, film, of, best, onChart]);

  // Another decade in the same place begins at its top
  const songList = useRef<FlatList<number>>(null);
  const [near, setNear] = useState(false);
  useEffect(() => { songList.current?.scrollToOffset({ offset: 0, animated: false }); }, [language, best]);

  const draw = useCallback(({ item, index }: { item: number; index: number }) => (lib ? <Line lib={lib} row={item} place={index + 1} /> : null), [lib]);

  if (!list) {
    const none = missing && waited;
    return (
      <Screen title={LIST.title} back>
        <View style={styles.sentence}>
          <Body accessibilityLiveRegion="polite">{!none ? WORDS.loading : onChart ? FIND.noChart : LIST.none}</Body>
          {none && <Button label={LIST.search} onPress={openSearch} />}
        </View>
      </Screen>
    );
  }
  const { title, rows, order } = list;
  const about = onChart ? chartNote(chart.at, list.about) : list.about;
  const code = decade?.language ?? (language && lib?.shop.song(rows[0] ?? 0).language);
  // A singer and a film have the colour and the picture of their best known song, everything else only its colour
  const first = rows[0] === undefined ? undefined : songs.kept(rows[0]);
  const wall = rows[0] === undefined ? 0 : (wallsOf([rows[0]], lib)[0] ?? 0);
  const art = first && (singer || film) ? { ...artOf(first), title: singer || film, ...(singer && { form: "round" as const }) } : { title: "♪" };
  const head = (
    <>
      <Board title={title} wall={wall} picture={(size) => <Tile {...art} wall={wall} size={size} />}>
        <Body style={{ color: theme.onWall }}>{LIST.count(rows.length, order)}</Body>
        {about && <Body style={{ color: theme.onWall }}>{about}</Body>}
      </Board>
      {lib && code && <DecadeRow lib={lib} code={code} decade={decade?.decade} />}
    </>
  );
  return (
    <Screen title="" back head="wall" wall={wall} scroll={false}>
      <FlatList
        ref={songList} testID="songs" keyboardShouldPersistTaps="handled" data={rows} renderItem={draw} keyExtractor={String} initialNumToRender={12} maxToRenderPerBatch={12} windowSize={11} contentContainerStyle={styles.list}
        ListHeaderComponent={head}
        ListFooterComponent={singer || film ? <Related singer={singer} film={film} of={of} near={near || rows.length < SHORT} /> : undefined}
        onEndReached={() => setNear(true)} onEndReachedThreshold={1}
      />
    </Screen>
  );
}

/** A language has thousands of songs, so a line is only drawn again when its own song changes */
const Line = memo(function Line({ lib, row, place }: { lib: Library; row: number; place: number }) {
  const { songs } = useApp();
  return <ListedSong lib={lib} row={row} place={place} onPress={() => openSong(songs.keyOf(row), "list")} />;
});

/** A song of our list, with the same facts as in the website's lists. For Search too */
export function ListedSong({ lib, row, place, onPress }: { lib: Library; row: number; place?: number | undefined; onPress: () => void }) {
  const { songs } = useApp();
  return <SongRow song={songs.kept(row)} facts={shortFacts(factsOf(lib, row))} wall={wallsOf([row], lib)[0] ?? 0} place={place} onPress={onPress} />;
}

const styles = StyleSheet.create({
  list: { paddingBottom: PAD },
  sentence: { alignItems: "flex-start", gap: PAD, padding: PAD },
});
