// "Your songs in numbers": a street of painted houses with one fact on each. The website's numbers.ts finds the facts and their words, from the
// likes, the playlists and the history on this phone. Nothing of it is sent, except what the listener shares.
import { router } from "expo-router";
import { type ReactNode, useMemo } from "react";
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useApp, useWatch } from "../app-context.tsx";
import type { Songs } from "../contracts.ts";
import { openSearch, openSong } from "../go.ts";
import { pageFor } from "../links.ts";
import { Button } from "../parts/button.tsx";
import { Door } from "../parts/door.tsx";
import { Icon } from "../parts/icon.tsx";
import { OWN_NAMES } from "../parts/languages.tsx";
import { wallsOf } from "../parts/paint.ts";
import { Screen } from "../parts/screen.tsx";
import { Sign } from "../parts/sign.tsx";
import { BIG, GAP, GROW, PAD, PRESSED, ROUND, TARGET, useTheme, wallOf } from "../parts/theme.ts";
import { Body, Heading, Quiet } from "../parts/words.tsx";
import { open } from "../share.ts";
import { bestList, COLOURS, ENOUGH, type Fact, facts, languageList, languageName, type Library, type Mine, type Numbers, numbers } from "../shared.ts";
import { useMine } from "../taste.ts";
import { NUMBERS, WORDS } from "../texts.ts";

/** How high the large words may be, as a part of the width of their house. Two songs stand side by side, each in half a house */
const WIDE = 0.26, HALF = 0.5;
/** The wall of the way to this page, and its painted words on one line */
const DOOR = 5, ONE_LINE = 0.13;
/** Painted words do not grow with the phone's text. A longer name stands there in plain letters, which do */
const PAINTED = 60;

/** Where a tap leads, and what a screen reader says about it */
interface Way { hint: string; go: () => void }

export function NumbersPage() {
  const theme = useTheme();
  const { site, songs } = useApp();
  useWatch(songs);
  const mine = useMine();
  const { lib } = songs;
  const count = lib?.shop.songs.length; // the chart songs come late
  const found = useMemo(() => (lib && mine ? numbers(lib, mine) : null), [count, lib, mine]);
  return (
    <Screen title="" back>
      <View style={styles.head}><Sign title={NUMBERS.title} room={0.34} colour={theme.text} /></View>
      {!found || !lib || !mine ? <Body style={styles.loading}>{WORDS.loading}</Body>
        : found.songs < ENOUGH ? <Soon songs={found.songs} />
        : (
          <>
            <Street found={found} lib={lib} mine={mine} songs={songs} />
            {site !== "" && <Button kind="yellow" icon="share" label={NUMBERS.share} onPress={() => open(wordsFor(found, site))} style={styles.share} />}
          </>
        )}
      <Quiet style={styles.here}>{NUMBERS.here}</Quiet>
    </Screen>
  );
}

/** The way to this page from the Library: a wall over the whole width. No props */
export function NumbersHouse() {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={`${NUMBERS.title}, ${NUMBERS.door}`} onPress={() => router.navigate("/numbers")}
      style={({ pressed }) => [styles.way, wallOf(theme, DOOR), pressed && { opacity: PRESSED }]}
    >
      <Sign title={NUMBERS.title} room={ONE_LINE} colour={theme.onWall} />
      <View style={styles.ground}>
        <Quiet style={[styles.under, { color: theme.onWall }]}>{NUMBERS.door}</Quiet>
        <Door frame={theme.onWall} wings={theme.foot(DOOR)} />
      </View>
    </Pressable>
  );
}

// ---------------------------------------------------------------------------------------------------------------------
// The street

function Street({ found, lib, mine, songs }: { found: Numbers; lib: Library; mine: Mine; songs: Songs }) {
  const all = useMemo(() => facts(found).map((fact) => ours(fact, found)), [found]);
  const walls = useMemo(() => paint(all, lib), [all, lib]);
  const spoken = useMemo(() => spokenThen(lib, mine), [lib, mine]);

  const list = (page: string, hint: string = NUMBERS.opensList): Way | undefined => (page ? { hint, go: () => router.navigate(pageFor(page)) } : undefined);
  const song = (row: number): Way => ({ hint: NUMBERS.opensSong, go: () => openSong(songs.keyOf(row), "list") });
  /** A decade leads to its best known songs in one language: the one that most of the listener's songs from it have */
  const decade = (key: string, name: string): Way | undefined => {
    const code = spoken.get(key);
    return code === undefined ? undefined : list(bestList(code, Number(key)), NUMBERS.opensDecade(languageName(lib, code), name));
  };
  const share = (about: Fact["about"], { key, name }: { key: string; name: string }) => (about === "decades" ? decade(key, name) : list(languageList(name)));

  return (
    <View style={styles.street}>
      {all.map((fact, i) => {
        const wall = walls[i] ?? 0;
        const [row, ...others] = fact.rows;
        const only = fact.about === "languages" || fact.about === "decades" ? alone(found[fact.about]) : undefined;
        const way = fact.page ? list(fact.page) : only ? share(fact.about, only) : fact.about !== "films" && row !== undefined && !others.length ? song(row) : undefined;
        const most = Math.max(...fact.bars.map((bar) => bar.songs));
        return (
          <House key={fact.about} first={i === 0} fact={fact} wall={wall} way={way} half={fact.about === "oldest" || fact.about === "newest"}>
            {fact.names.map(({ name, songs, page }) => <Line key={name + page} name={name} songs={songs} wall={wall} first={i === 0} way={list(page)} />)}
            {fact.bars.map((bar) => (
              <Line key={bar.key} name={bar.name} own={fact.about === "languages" ? OWN_NAMES[bar.key] : undefined} songs={bar.songs} most={most} wall={wall} first={i === 0} way={bar.songs ? share(fact.about, bar) : undefined} />
            ))}
            {fact.about !== "films" && others.length > 0 && fact.rows.map((row) => <Line key={row} name={lib.shop.song(row).title} wall={wall} first={i === 0} way={song(row)} />)}
          </House>
        );
      })}
    </View>
  );
}

/** Two houses speak of what the website has and the app calls by another name */
function ours(fact: Fact, { listed }: Numbers): Fact {
  if (fact.about === "songs") return { ...fact, under: NUMBERS.all };
  if (fact.about === "lists" && listed) return { ...fact, over: NUMBERS.inPlaylists(listed.lists, listed.songs.length) };
  return fact;
}

/** The only language, or the only decade. Then there are no bars, and the large words name it */
function alone(share: Numbers["languages"]) {
  const some = share?.counts.filter(({ songs }) => songs) ?? [];
  return some.length === 1 ? some[0] : undefined;
}

/** For every decade the language that most of the listener's songs from it have */
function spokenThen(lib: Library, { likes, lately, lists }: Mine): Map<string, string> {
  const counts = new Map<string, Map<string, number>>();
  for (const id of new Set([...likes, ...lately, ...lists.flatMap(({ songs }) => songs)].map((song) => song.id))) {
    const song = lib.shop.songs[lib.shop.rowOf.get(id) ?? -1];
    if (!song?.year || !languageName(lib, song.language)) continue;
    const decade = String(song.year - (song.year % 10));
    const here = counts.get(decade) ?? new Map<string, number>();
    counts.set(decade, here.set(song.language, (here.get(song.language) ?? 0) + 1));
  }
  return new Map([...counts].map(([decade, here]) => [decade, [...here].sort((a, b) => b[1] - a[1])[0]?.[0] ?? ""]));
}

/** A song or a film has the colour that it has everywhere. Every other house gets one that neither neighbour has, the rarest first */
function paint(all: Fact[], lib: Library): number[] {
  const known = all.flatMap(({ rows: [row] }) => (row === undefined ? [] : [row]));
  const given = wallsOf(known, lib);
  const walls = all.map(({ rows: [row] }) => (row === undefined ? -1 : (given[known.indexOf(row)] ?? 0)));
  walls.forEach((wall, i) => {
    if (wall >= 0) return;
    const rarest = Array.from({ length: COLOURS }, (_, colour) => ({ colour, times: walls.filter((other) => other === colour).length }))
      .filter(({ colour }) => colour !== walls[i - 1] && colour !== walls[i + 1]).sort((a, b) => a.times - b.times);
    walls[i] = rarest[0]?.colour ?? 0;
  });
  return walls;
}

// ---------------------------------------------------------------------------------------------------------------------
// A house

/** The first one is painted, the others stand on plain ground and have their colour only in the bars and the door. Its front with the large words, a door if there is a way in, and at its foot the lines. A screen reader hears the front as one sentence */
function House({ fact: { over, big, under, bars, note }, first, wall, way, half, children }: { fact: Fact; first: boolean; wall: number; way: Way | undefined; half: boolean; children?: ReactNode }) {
  const theme = useTheme();
  const { fontScale } = useWindowDimensions();
  const colour = { color: first ? theme.onWall : theme.text };
  const front = (
    <>
      <View style={styles.words}>
        <Body style={[colour, styles.over]}>{over}</Body>
        {big.length <= PAINTED ? <Sign title={big} room={half ? HALF : WIDE} colour={colour.color} /> : <Heading level={2} style={colour}>{big}</Heading>}
      </View>
      <View style={styles.ground}>
        <View style={styles.under}>
          {under !== "" && <Body style={colour}>{under}</Body>}
          {note !== "" && <Quiet style={first && colour}>{note}</Quiet>}
        </View>
        {way && <Door width={half ? 28 : 40} frame={first ? theme.onWall : theme.rim(wall)} wings={theme.foot(wall)} />}
      </View>
    </>
  );
  const says = [`${over}: ${big}`, under, bars.map(({ name, songs }) => `${name} ${songs}`).join(", "), note.replace(/\.$/, "")].filter(Boolean).join(". ");
  return (
    <View style={[styles.house, { flexBasis: half ? 150 * Math.min(Math.max(fontScale, 1), GROW) : "100%" }, first ? wallOf(theme, wall) : { backgroundColor: theme.card }]}>
      {way
        ? <Pressable accessibilityRole="button" accessibilityLabel={says} accessibilityHint={way.hint} onPress={way.go} style={({ pressed }) => [styles.front, pressed && { opacity: PRESSED }]}>{front}</Pressable>
        : <View accessible accessibilityRole="header" accessibilityLabel={says} style={styles.front}>{front}</View>}
      {children}
    </View>
  );
}

/** A line at the foot of a house: a name, how many songs, and with `most` a bar that is as long as its number is large */
function Line({ name, own, songs, most, wall, first, way }: { name: string; own?: string | undefined; songs?: number | undefined; most?: number | undefined; wall: number; first: boolean; way: Way | undefined }) {
  const theme = useTheme();
  const colour = { color: first ? theme.onWall : theme.text };
  const says = songs === undefined ? name : `${name}, ${WORDS.songs(songs)}`;
  const inside = (
    <>
      <View style={styles.names}>
        <Body style={[colour, styles.name]}>{name}{own && <Text style={styles.own}>{`  ${own}`}</Text>}</Body>
        {songs !== undefined && <Body style={[colour, styles.count]}>{songs.toLocaleString("en-IN")}</Body>}
        <View style={styles.go}>{way && <Icon name="go" size={16} colour={colour.color} />}</View>
      </View>
      {most !== undefined && songs !== undefined && songs > 0 && <View style={[styles.bar, { width: `${(100 * songs) / most}%`, backgroundColor: first ? theme.onWall : theme.glow(wall) }]} />}
    </>
  );
  if (!way) return <View accessible accessibilityLabel={says} style={styles.line}>{inside}</View>;
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={says} accessibilityHint={way.hint} onPress={way.go}
      style={({ pressed }) => [styles.line, { backgroundColor: first ? theme.foot(wall) : theme.soft, opacity: pressed ? PRESSED : 1 }]}
    >
      {inside}
    </Pressable>
  );
}

// ---------------------------------------------------------------------------------------------------------------------
// Fewer than ten songs

const SOON = 3;

/** How many songs are missing, as doors that are still to be painted, and a way to more */
function Soon({ songs }: { songs: number }) {
  const theme = useTheme();
  const colour = { color: theme.onWall };
  const [wall, foot] = [theme.wall(SOON), theme.foot(SOON)];
  return (
    <View style={[styles.painted, wallOf(theme, SOON)]}>
      <View style={[styles.front, styles.soon]}>
        <View accessible accessibilityRole="header" accessibilityLabel={`${NUMBERS.soon}: ${NUMBERS.toGo(ENOUGH - songs)}`} style={styles.words}>
          <Body style={[colour, styles.over]}>{NUMBERS.soon}</Body>
          <Sign title={NUMBERS.toGo(ENOUGH - songs)} room={WIDE} colour={theme.onWall} />
        </View>
        <View style={styles.doors}>
          {Array.from({ length: ENOUGH }, (_, i) => <Door key={i} width={24} frame={i < songs ? theme.onWall : foot} wings={i < songs ? theme.yellow : wall} />)}
        </View>
        <Body style={colour}>{NUMBERS.why} {NUMBERS.have(songs)}</Body>
        <Body style={colour}>{NUMBERS.how}</Body>
        <Button kind="yellow" wall={SOON} icon="search" label={NUMBERS.find} onPress={openSearch} />
      </View>
    </View>
  );
}

// ---------------------------------------------------------------------------------------------------------------------
// Share

/** What a friend reads: the best three facts in one sentence, and the website's address */
export function wordsFor(found: Numbers, site: string): string {
  const [singer] = found.singers;
  const [film] = found.films;
  const [decade, language] = [found.decades, found.languages].map((share) => share?.counts.reduce((best, one) => (one.songs > best.songs ? one : best)));
  const told = [
    singer && NUMBERS.by(singer.songs, singer.name),
    film && NUMBERS.from(film.songs, film.name),
    decade && NUMBERS.from(decade.songs, `the ${decade.name}`),
    language && NUMBERS.in(language.songs, language.name),
    found.oldest && NUMBERS.oldest(found.oldest.year),
  ].filter((one) => one !== undefined && one !== null).slice(0, 3);
  return `${NUMBERS.friend(found.songs, told)}\n${site}`;
}

const styles = StyleSheet.create({
  head: { paddingHorizontal: PAD, paddingBottom: PAD },
  loading: { padding: PAD },
  street: { flexDirection: "row", flexWrap: "wrap", gap: GAP, paddingHorizontal: PAD },
  house: { flexGrow: 1, gap: GAP, paddingBottom: 8, borderRadius: BIG },
  painted: { marginHorizontal: PAD, borderRadius: BIG },
  /** From the first page of the library to this one */
  way: { gap: 6, marginHorizontal: PAD, paddingTop: 14, paddingHorizontal: PAD, borderRadius: BIG },
  front: { flexGrow: 1, justifyContent: "space-between", gap: 6, paddingTop: 14, paddingHorizontal: PAD },
  words: { gap: 2 },
  over: { fontWeight: "600" },
  ground: { flexDirection: "row", alignItems: "flex-end", gap: 10 },
  under: { flex: 1, gap: 4, paddingBottom: 14 },
  line: { minHeight: TARGET, justifyContent: "center", gap: 6, marginHorizontal: 8, paddingHorizontal: PAD - 8, paddingVertical: 7, borderRadius: ROUND },
  names: { flexDirection: "row", alignItems: "center", gap: 10 },
  name: { flex: 1, fontWeight: "600" },
  own: { fontWeight: "400" },
  count: { fontWeight: "700" },
  go: { width: 16 },
  /** It grows from the left edge, and only its end is round */
  bar: { height: 10, minWidth: 4, borderTopRightRadius: ROUND, borderBottomRightRadius: ROUND, marginBottom: 4 },
  soon: { gap: 12, paddingBottom: PAD },
  doors: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  share: { marginTop: PAD, marginHorizontal: PAD },
  here: { padding: PAD },
});
