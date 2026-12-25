// What the pages of the library share: what the store holds, kept up to date, the list of stored songs with its wall and its search, and the second question.
import { useFocusEffect } from "expo-router";
import { memo, type ReactElement, type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { AccessibilityInfo, FlatList, Platform, type StyleProp, TextInput, type TextInputInstance, type TextStyle, View } from "react-native";
import { useApp, useWatch } from "../app-context.tsx";
import type { App, From, Kept } from "../contracts.ts";
import { openSearch, openSong } from "../go.ts";
import { Board } from "../parts/board.tsx";
import { Button, IconButton } from "../parts/button.tsx";
import { Icon, type IconName } from "../parts/icon.tsx";
import { wallsOf } from "../parts/paint.ts";
import { Panel } from "../parts/panel.tsx";
import { SongRow, type SongRowProps } from "../parts/row.tsx";
import { useEdges } from "../parts/screen.tsx";
import { GAP, GROW, PAD, TARGET, useTheme } from "../parts/theme.ts";
import { Doorway, MarkTile, Tile } from "../parts/tile.tsx";
import { Body } from "../parts/words.tsx";
import { factsOf, fold, shortFacts } from "../shared.ts";
import { LIBRARY, WORDS } from "../texts.ts";

/** From so many songs on, a list has a search */
const LONG = 10;

// ---------------------------------------------------------------------------------------------------------------------
// What the store holds

/** Always the same function: with a new one for each drawing, the page would ask the store again and again without an end */
const latest = <T,>(_: T, now: T): T => now;

/**
 * Asks the store, and again after every change, but only while the page is in sight. answer is undefined until then.
 * ask and merge have to stay the same between two drawings (useCallback).
 * change() shows something new at once and lets the store follow. The store has the word again when all changes are through,
 * so a quick second tap counts from what the first one has left. false: the store could not do it, and shows what it has.
 */
export function useStored<T>(ask: () => Promise<T>, merge: (old: T, now: T) => T = latest) {
  const { store } = useApp();
  const [answer, setAnswer] = useState<T>();
  const [self] = useState(() => {
    const self = {
      /** What is on screen, or will be with the next drawing */
      newest: undefined as T | undefined,
      /** Changes that the store has not done yet */
      open: 0,
      line: Promise.resolve() as Promise<unknown>,
      load: () => {},
      show(now: T) {
        if (now === self.newest) return;
        self.newest = now;
        setAnswer(() => now);
      },
      now: () => self.newest,
      change(to: (now: T) => T, task: () => Promise<unknown>): Promise<boolean> {
        if (self.newest !== undefined) self.show(to(self.newest));
        self.open++;
        const turn = self.line.then(task).then(() => true, () => false);
        self.line = turn.then(() => { if (--self.open === 0) self.load(); });
        return turn;
      },
    };
    return self;
  });

  useFocusEffect(useCallback(() => {
    let [asking, again, gone] = [false, false, false];
    const load = async () => {
      again = true;
      if (asking) return;
      asking = true;
      while (again && !gone) {
        again = false;
        const now = await ask().catch(() => undefined);
        if (now !== undefined && !again && !gone && !self.open) self.show(self.newest === undefined ? now : merge(self.newest, now));
      }
      asking = false;
    };
    self.load = () => { if (!self.open) void load(); };
    self.load();
    const stop = store.watch(() => self.load());
    return () => {
      gone = true;
      self.load = () => {};
      stop();
    };
  }, [ask, merge, self, store]));

  return { answer, now: self.now, change: self.change };
}

const alike = (a: Kept, b: Kept) => a.title === b.title && a.film === b.film && a.year === b.year && a.language === b.language && a.singers.join("\n") === b.singers.join("\n");

/** The songs as they are now. One that has not changed stays the same object, and a list of such songs the same list: then nothing is drawn again */
export function mergeSongs(old: Kept[], now: Kept[]): Kept[] {
  const before = new Map(old.map((song) => [song.key, song]));
  const songs = now.map((song) => {
    const was = before.get(song.key);
    return was && alike(was, song) ? was : song;
  });
  return songs.length === old.length && songs.every((song, i) => song === old[i]) ? old : songs;
}

// ---------------------------------------------------------------------------------------------------------------------
// Search inside a list

/** Title, film and singers of a song, in small letters and folded. Worked out at the first search, and kept as long as the song is there */
const names = new WeakMap<Kept, [plain: string, sound: string][]>();

function namesOf(song: Kept): [plain: string, sound: string][] {
  let known = names.get(song);
  if (!known) names.set(song, (known = [song.title, song.film, ...song.singers].map((name) => [name.toLowerCase(), fold(name)])));
  return known;
}

/**
 * The songs whose title, film or a singer has what was typed, in the order of the list. Any spelling counts, as in the search
 * for all songs, and also the plain letters: a word that is half typed can sound different, and fold knows no Tamil letters.
 * If no song has it as it stands: those that have each of its words somewhere, such as "arijit aashiqui".
 */
export function songsLike(songs: Kept[], text: string): Kept[] {
  const having = (words: string[]) => {
    const wanted = words.map((word) => [word.toLowerCase(), fold(word)] as const);
    return songs.filter((song) => wanted.every(([plain, sound]) => namesOf(song).some((name) => name[0].includes(plain) || (sound !== "" && name[1].includes(sound)))));
  };
  const typed = text.trim();
  const found = having([typed]);
  const words = typed.split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word));
  return found.length || !words.length ? found : having(words);
}

// ---------------------------------------------------------------------------------------------------------------------
// The list

/** An artist song that was taken back, or any while the player is switched off. Before the catalogue is open we cannot know, and say nothing */
const isGone = ({ key }: Kept, { artists, player }: App) => key.startsWith("o:") && (!player.on || (artists.read && !artists.of(key)));

/** What stands under a title: the same as in every other list. For a song that has left our list, what was stored with it has to do */
export function factsFor(song: Kept, app: App): string[] {
  if (isGone(song, app)) return [LIBRARY.gone];
  const { title, singers, film, key } = song;
  const year = song.year ? String(song.year) : "";
  if (key.startsWith("o:")) return [singers.join(", "), year].filter(Boolean);
  const { lib } = app.songs;
  const row = app.songs.rowOf(key);
  return shortFacts(lib && row !== undefined ? factsOf(lib, row) : { title, singers, film, filmKind: "Album", year, language: "", explicit: false });
}

/** The colour and the facts of a song. They change when the songs or the artist songs open */
export function useFacts(song: Kept): { wall: number; facts: string[]; gone: boolean } {
  const app = useApp();
  useWatch(app.songs, app.artists);
  return { wall: wallsOf([song], app.songs.lib)[0] ?? 0, facts: factsFor(song, app), gone: isGone(song, app) };
}

type Extra = (song: Kept) => NonNullable<SongRowProps["extra"]>;

const Row = memo(function Row({ song, open, extra }: { song: Kept; open: (song: Kept) => void; extra: Extra | undefined }) {
  const { wall, facts, gone } = useFacts(song);
  const row = <SongRow song={song} facts={facts} wall={wall} onPress={() => open(song)} extra={extra?.(song)} />;
  return gone ? <View style={{ opacity: 0.65 }}>{row}</View> : row;
});

const keyOf = ({ key }: Kept) => key;
const NONE: Kept[] = [];

export interface SavedSongsProps {
  /** Its name, painted on the board at the top */
  title: string;
  wall: number;
  /** The sign on its picture. Without one it has the first letter of its name */
  icon?: IconName | undefined;
  /** undefined: the store has not answered yet */
  songs: Kept[] | undefined;
  /** Where its songs are opened from: see From in contracts.ts */
  from: From;
  /** Beside the number of songs, such as "newest first" */
  order?: string | undefined;
  /** What to say while there is no song in it */
  empty: string;
  /** "Play" and "Shuffle", as soon as there are artist songs in it */
  play?: boolean | undefined;
  /** More lines for the menu of a song */
  extra?: Extra | undefined;
  /** Rows of another kind, for a mode in which the list is changed: without search, "Play" and "Shuffle" */
  row?: ((song: Kept, place: number) => ReactElement) | undefined;
  /** What stands below the songs, but not while they are searched or changed. near: the listener comes to their end */
  foot?: ((near: boolean) => ReactElement) | undefined;
  /** Buttons at the foot of the board: <Button kind="wall" style={FOOT} … /> */
  children?: ReactNode;
}

/** For a button at the foot of the board: they share its width, and large text gets lines of its own */
export const FOOT = { flexGrow: 1 } as const;

/** A list of stored songs. However long it is, only the rows near the screen are there */
export function SavedSongs({ title, wall, icon, songs, from, order, empty, play = false, extra, row, foot, children }: SavedSongsProps) {
  const theme = useTheme();
  const edges = useEdges();
  const { artists, player } = useApp();
  useWatch(artists);
  const [text, setText] = useState("");
  const [near, setNear] = useState(false);

  const all = songs ?? NONE;
  const searching = !row && text.trim() !== "";
  const shown = searching ? songsLike(all, text) : all;
  const count = WORDS.songs(all.length);
  const sounding = player.on ? all.flatMap(({ key }) => (key.startsWith("o:") && artists.of(key) ? [key] : [])) : [];

  // A tap on an artist song plays it, and then those that stand below it in the whole list, also after a search. Every other song opens its page.
  const open = useCallback((song: Kept) => {
    if (player.on && artists.of(song.key)) player.play(all.map(keyOf), song.key);
    else openSong(song.key, from);
  }, [all, artists, from, player]);

  // Only artist songs. Mixed, each of them gets its turn: the list begins anywhere, goes on from the top, and the player mixes what comes after the first song.
  const start = (mixed: boolean) => {
    const first = mixed ? Math.floor(Math.random() * sounding.length) : 0;
    player.shuffle(false);
    player.play([...sounding.slice(first), ...sounding.slice(0, first)], sounding[first]);
    if (mixed) player.shuffle(true);
  };

  const draw = useCallback(({ item, index }: { item: Kept; index: number }) => (row ? row(item, index) : <Row song={item} open={open} extra={extra} />), [extra, open, row]);

  const head = (
    <>
      <Board
        title={title} wall={wall} picture={(size) => (icon ? <MarkTile icon={icon} wall={wall} size={size} /> : <Tile title={title} wall={wall} size={size} />)}
        foot={
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: GAP }}>
            {play && !row && sounding.length > 0 && (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: GAP, width: "100%" }}>
                <Button kind="yellow" wall={wall} icon="play" label={WORDS.play} onPress={() => start(false)} style={FOOT} />
                <Button kind="wall" wall={wall} icon="shuffle" label={LIBRARY.shuffle} onPress={() => start(true)} style={FOOT} />
              </View>
            )}
            {children}
          </View>
        }
      >
        {songs ? <Told style={{ color: theme.onWall }}>{searching ? LIBRARY.found(shown.length, count) : [count, all.length > 1 && order].filter(Boolean).join(", ")}</Told> : <Body> </Body>}
      </Board>
      {!row && (all.length >= LONG || text !== "") && <SearchBox list={title} text={text} onChange={setText} />}
    </>
  );

  return (
    <FlatList
      data={shown}
      keyExtractor={keyOf}
      renderItem={draw}
      ListHeaderComponent={head}
      ListEmptyComponent={!songs ? undefined : searching ? <Nothing street={false} text={LIBRARY.notFound} way={LIBRARY.everywhere} /> : <Nothing text={empty} />}
      ListFooterComponent={foot && songs && !row && !searching ? foot(near || all.length < LONG) : undefined}
      onEndReached={() => setNear(true)} onEndReachedThreshold={1}
      initialNumToRender={12} maxToRenderPerBatch={12} windowSize={9}
      keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
      contentContainerStyle={{ paddingBottom: edges.bottom + PAD }}
    />
  );
}

function SearchBox({ list, text, onChange }: { list: string; text: string; onChange: (text: string) => void }) {
  const theme = useTheme();
  const input = useRef<TextInputInstance>(null);
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8, minHeight: TARGET + 2, marginHorizontal: PAD, marginBottom: 8, paddingLeft: 16, borderWidth: 1, borderColor: theme.edge, borderRadius: TARGET / 2 + 1, backgroundColor: theme.card }}>
      <Icon name="search" size={20} colour={theme.quiet} />
      <TextInput
        ref={input} accessibilityLabel={LIBRARY.searchIn(list)} placeholder={LIBRARY.hint} placeholderTextColor={theme.quiet} value={text} onChangeText={onChange}
        autoCapitalize="none" autoCorrect={false} returnKeyType="search" maxFontSizeMultiplier={GROW}
        style={{ flex: 1, minWidth: 0, minHeight: TARGET, paddingVertical: 0, color: theme.text, fontSize: 16 }}
      />
      {text !== "" && <IconButton icon="close" label={LIBRARY.clear} onPress={() => { onChange(""); input.current?.focus(); }} />}
    </View>
  );
}

// ---------------------------------------------------------------------------------------------------------------------
// Words and panels

/** Friendly words where there is nothing yet, under a street of doors, and a way on: to the search for all songs, or another one. street: false where something was only not found */
export function Nothing({ text, way = LIBRARY.find, onPress = openSearch, street = true }: { text: string; way?: string | undefined; onPress?: (() => void) | undefined; street?: boolean | undefined }) {
  return (
    <View style={{ paddingHorizontal: 2 * PAD, paddingTop: PAD, paddingBottom: 2 * PAD, gap: PAD, alignItems: "center" }}>
      {street && <Doorway />}
      <Body style={{ textAlign: "center" }}>{text}</Body>
      <Button kind="yellow" label={way} onPress={onPress} />
    </View>
  );
}

/** A sentence that changes while the page is open. Android reads it out by itself, an iPhone wants to be asked */
export function Told({ children, style }: { children: string; style?: StyleProp<TextStyle> }) {
  const said = useRef(children);
  useEffect(() => {
    if (said.current === children) return;
    said.current = children;
    if (Platform.OS === "ios" && children) AccessibilityInfo.announceForAccessibility(children);
  }, [children]);
  return <Body accessibilityLiveRegion="polite" style={style}>{children}</Body>;
}

/** The second question, before something is gone for good. yes: what the button says that does it */
export function Sure({ title, text, yes, onYes, onClose }: { title: string; text: string; yes: string; onYes: () => void; onClose: () => void }) {
  return (
    <Panel title={title} onClose={onClose}>
      <View style={{ paddingHorizontal: PAD, gap: 12 }}>
        <Body>{text}</Body>
        <Button icon="delete" label={yes} onPress={onYes} />
        <Button kind="quiet" label={WORDS.cancel} onPress={onClose} />
      </View>
    </Panel>
  );
}
