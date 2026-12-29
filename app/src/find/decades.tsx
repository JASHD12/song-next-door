// "Go back in time": a door for every ten years of a language with enough songs. Which these are, and what is in their lists, stands in the
// website's lists.ts. The newest come first, so the way to the right leads back.
import { router } from "expo-router";
import { memo, useEffect, useMemo, useRef } from "react";
import { ScrollView, type ScrollViewInstance, StyleSheet, View } from "react-native";
import { useApp, useWatch } from "../app-context.tsx";
import { LANGUAGES } from "../data.ts";
import { bestOf, openList } from "../go.ts";
import { Button } from "../parts/button.tsx";
import { chosenLanguages, OWN_NAMES } from "../parts/languages.tsx";
import { GAP, PAD } from "../parts/theme.ts";
import { Heading } from "../parts/words.tsx";
import { asked, COLOURS, decadesOf, languageName, type Library } from "../shared.ts";
import { FIND, HOME, WORDS } from "../texts.ts";
import { Doors, type Place } from "./doors.tsx";

/** Whoever chose no language gets the three with the most songs, as on the rest of Home */
const FEW = 3;

/** For the languages of the listener: a row of doors for each, in the colour that its house has in Search */
export function Decades() {
  const { songs, store } = useApp();
  useWatch(songs, store);
  const { lib } = songs;
  const chosen = chosenLanguages(store).join();
  const streets = useMemo(() => {
    const codes = chosen ? chosen.split(",") : LANGUAGES.slice(0, FEW).map(([code]) => code);
    return codes.map((code) => ({ code, places: lib && doorsOf(lib, code) })).filter(({ places }) => !places || places.length > 1); // one door is no way back in time
  }, [lib, chosen]);
  if (!streets.length) return null;
  return (
    <>
      <Heading level={2} style={styles.title}>{FIND.back}</Heading>
      <View style={styles.streets}>{streets.map(({ code, places }) => <Doors key={code} places={places} low />)}</View>
    </>
  );
}

function doorsOf(lib: Library, code: string): Place[] {
  const at = LANGUAGES.findIndex(([known]) => known === code);
  const language = LANGUAGES[at]?.[1] ?? "";
  return newestFirst(lib, code).map((decade) => ({
    title: FIND.decade(decade), facts: [OWN_NAMES[code] ?? language], wall: at % COLOURS,
    says: FIND.songsOf(language, decade), open: () => openList({ best: { language: code, decade } }),
  }));
}

const newestFirst = (lib: Library, code: string): number[] => decadesOf(lib, code).slice().reverse();

/** The decade that the address of a list asks for, "hi-1990". null: none. The website's address.ts reads it, so both always agree */
export function decadeIn(best: string): { language: string; decade: number } | null {
  const what = best ? asked({ pathname: "/", search: `?${new URLSearchParams({ best })}` }) : null;
  return what && "best" in what ? what.best : null;
}

/**
 * Above the songs of a language: "All" and its decades, the open one with a tick. A tap changes the list in its place, so Back leads to
 * where the listener came from, however many decades they looked at.
 */
export const DecadeRow = memo(function DecadeRow({ lib, code, decade }: { lib: Library; code: string; decade: number | undefined }) {
  const row = useRef<ScrollViewInstance>(null);
  /** Where each button begins, so that the open one is in sight */
  const starts = useRef(new Map<number, number>());
  const show = (animated: boolean) => row.current?.scrollTo({ x: Math.max(0, (starts.current.get(decade ?? 0) ?? 0) - 2 * PAD), animated });
  useEffect(() => { if (starts.current.has(decade ?? 0)) show(true); }, [decade]);

  const language = languageName(lib, code);
  const all = newestFirst(lib, code);
  if (!all.length) return null;
  const to = (other: number | undefined) => router.setParams(other === undefined ? { language, best: undefined } : { language: undefined, best: bestOf(code, other) });
  return (
    <ScrollView ref={row} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      {[undefined, ...all].map((other) => (
        <View
          key={other ?? 0}
          onLayout={({ nativeEvent: { layout } }) => {
            starts.current.set(other ?? 0, layout.x);
            if (other === decade) show(false);
          }}
        >
          <Button
            label={other === undefined ? WORDS.all : FIND.decade(other)} says={other === undefined ? HOME.allOf(language) : FIND.songsOf(language, other)}
            selected={other === decade} onPress={() => to(other)}
          />
        </View>
      ))}
    </ScrollView>
  );
});

const styles = StyleSheet.create({
  title: { paddingHorizontal: PAD, paddingTop: 16, paddingBottom: 8 },
  streets: { gap: GAP },
  row: { gap: 8, paddingHorizontal: PAD, paddingVertical: 10 },
});
