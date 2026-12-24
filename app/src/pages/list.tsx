// The songs of a singer, a film or a language, best known first: /list?singer=…, /list?film=…&of=…, /list?language=…
import { useLocalSearchParams } from "expo-router";
import { memo, useCallback, useEffect, useMemo, useState } from "react";
import { FlatList, StyleSheet, View } from "react-native";
import { useApp, useWatch } from "../app-context.tsx";
import { openSearch, openSong } from "../go.ts";
import { Button } from "../parts/button.tsx";
import { wallsOf } from "../parts/paint.ts";
import { SongRow } from "../parts/row.tsx";
import { Screen } from "../parts/screen.tsx";
import { useTheme } from "../parts/theme.ts";
import { Body } from "../parts/words.tsx";
import { factsOf, type Library, listOf, shortFacts } from "../shared.ts";
import { LIST, WORDS } from "../texts.ts";

/** What stands in the address under this name. Of several the first one, "" for none */
const one = (value: string | string[] | undefined): string => (Array.isArray(value) ? value[0] : value) ?? "";

export function ListPage() {
  const { songs } = useApp();
  useWatch(songs);
  const { lib } = songs;
  const theme = useTheme();
  const params = useLocalSearchParams();
  const [language, singer, film, of] = [one(params["language"]), one(params["singer"]), one(params["film"]), Number(one(params["of"])) || 0];

  /** Goes up when songs of the chart come */
  const count = lib?.shop.songs.length ?? 0;
  const list = useMemo(() => lib && listOf(lib, language ? { language } : singer ? { singer } : { film, of }), [lib, count, language, singer, film, of]);

  // A song of the chart may bring this list, and it comes late. Until then nobody reads that we do not have it.
  const missing = !!lib && !list;
  const [waited, setWaited] = useState(false);
  useEffect(() => {
    if (!missing) return;
    let here = true;
    setWaited(false);
    void songs.wait(of).then(() => { if (here) setWaited(true); });
    return () => { here = false; };
  }, [songs, missing, language, singer, film, of]);

  const draw = useCallback(({ item }: { item: number }) => (lib ? <Line lib={lib} row={item} /> : null), [lib]);

  if (!list) {
    const none = missing && waited;
    return (
      <Screen title={LIST.title} back head="yellow">
        <View style={styles.sentence}>
          <Body accessibilityLiveRegion="polite">{none ? LIST.none : WORDS.loading}</Body>
          {none && <Button label={LIST.search} onPress={openSearch} />}
        </View>
      </Screen>
    );
  }
  const { title, rows } = list;
  return (
    <Screen title={title} back head="yellow" scroll={false}>
      <FlatList
        data={rows} renderItem={draw} keyExtractor={String} contentContainerStyle={styles.list}
        ListHeaderComponent={<Body style={[styles.count, { backgroundColor: theme.yellow, color: theme.onYellow }]}>{LIST.count(rows.length)}</Body>}
        initialNumToRender={12} maxToRenderPerBatch={12} windowSize={11}
      />
    </Screen>
  );
}

/** A language has thousands of songs, so a line is only drawn again when its own song changes */
const Line = memo(function Line({ lib, row }: { lib: Library; row: number }) {
  const { songs } = useApp();
  return <ListedSong lib={lib} row={row} onPress={() => openSong(songs.keyOf(row), "list")} />;
});

/** A song of our list, with the same facts as in the website's lists. For Search too */
export function ListedSong({ lib, row, onPress }: { lib: Library; row: number; onPress: () => void }) {
  const { songs } = useApp();
  const facts = factsOf(lib, row);
  return <SongRow song={songs.kept(row)} facts={[...shortFacts(facts), ...(facts.explicit ? [WORDS.explicit] : [])]} wall={wallsOf([row], lib)[0] ?? 0} onPress={onPress} />;
}

const styles = StyleSheet.create({
  list: { paddingBottom: 24 },
  count: { paddingHorizontal: 12, paddingBottom: 12 },
  sentence: { alignItems: "flex-start", gap: 12, padding: 12 },
});
