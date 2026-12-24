// A playlist: its songs in the listener's own order. The mode "Edit" sorts them, takes some out, gives the list another name or deletes it.
import { router, useLocalSearchParams } from "expo-router";
import { memo, type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { Pressable, Text, TextInput, type TextInputInstance, View } from "react-native";
import { useApp } from "../app-context.tsx";
import type { Kept, Playlist } from "../contracts.ts";
import { SuggestedSongs } from "../find/suggest.tsx";
import { Button, IconButton } from "../parts/button.tsx";
import { Icon } from "../parts/icon.tsx";
import { Panel } from "../parts/panel.tsx";
import { inRow } from "../parts/row.tsx";
import { Screen } from "../parts/screen.tsx";
import { GROW, PAD, ROUND, TARGET, useGrow, useTheme } from "../parts/theme.ts";
import { Body, Quiet } from "../parts/words.tsx";
import { ShareList } from "../share-list.tsx";
import { COLOURS } from "../shared.ts";
import { PLAYLIST, WORDS } from "../texts.ts";
import { FOOT, mergeSongs, Nothing, SavedSongs, Sure, Told, useFacts, useStored } from "./saved.tsx";

/** The wall of a playlist, here and on the first page of the Library */
export const wallOf = (id: number) => id % COLOURS;

/** Milliseconds. After a move the neighbour stands under the thumb. A tap that comes so soon is a second one for the song that moved: nobody reads and decides as fast */
const QUICK = 600;
/** The arrows grow with the phone's text, as every other sign on a button, but only so far that they fit into it */
const LARGEST = 1.5;
/** Characters, as for all texts that we restore from a file */
const LONGEST = 300;

interface List { playlist: Playlist; songs: Kept[] }
/** What the bar at the bottom says. back: where a song was, for "Undo" */
interface Done { said: string; back?: { song: Kept; place: number } | undefined; /** The song is not in the list any more */ out?: boolean }

const placeOf = (songs: Kept[], key: string) => songs.findIndex((song) => song.key === key);

/** The songs with this one at this place, whether it was among them or not */
function placed(songs: Kept[], song: Kept, place: number): Kept[] {
  const others = songs.filter(({ key }) => key !== song.key);
  return [...others.slice(0, place), song, ...others.slice(place)];
}

const toLibrary = () => router.dismissTo("/library");

export function PlaylistPage() {
  const { id: address } = useLocalSearchParams<{ id: string }>();
  const id = Number(address);
  const { store } = useApp();
  const [editing, edit] = useState(false);
  const [panel, open] = useState<"name" | "delete" | null>(null);
  const [done, setDone] = useState<Done | null>(null);

  /** While its page goes away, a deleted playlist looks as it was */
  const leaving = useRef(false);
  const { answer: list, now, change } = useStored<List | null>(
    useCallback(() => store.playlist(id), [store, id]),
    useCallback((old: List | null, next: List | null) => (next ? { ...next, songs: mergeSongs(old?.songs ?? [], next.songs) } : leaving.current ? old : next), []),
  );
  const songsNow = useCallback(() => now()?.songs ?? [], [now]);

  /** Shows something new at once, and says so if the phone cannot store it */
  const follow = useCallback((to: (list: List) => List, task: () => Promise<unknown>) => {
    void change((old) => old && to(old), task).then((well) => { if (!well) setDone({ said: PLAYLIST.failed }); });
  }, [change]);

  const move = useCallback((song: Kept, to: number) => {
    const songs = songsNow();
    const from = placeOf(songs, song.key);
    if (from < 0 || to === from || to < 0 || to >= songs.length) return;
    // Several taps for one song are one way: "Undo" leads back to where it began
    setDone((last) => ({ said: PLAYLIST.moved(song.title, to + 1, songs.length), back: last?.back?.song.key === song.key && !last.out ? last.back : { song, place: from } }));
    follow((old) => ({ ...old, songs: placed(old.songs, song, to) }), () => store.move(id, song.key, to));
  }, [follow, id, songsNow, store]);

  const takeOut = useCallback((song: Kept) => {
    const place = placeOf(songsNow(), song.key);
    if (place < 0) return;
    setDone({ said: PLAYLIST.isOut(song.title), back: { song, place }, out: true });
    follow((old) => ({ ...old, songs: old.songs.filter(({ key }) => key !== song.key) }), () => store.takeOut(id, song.key));
  }, [follow, id, songsNow, store]);

  const undo = ({ song, place }: { song: Kept; place: number }) => {
    follow((old) => ({ ...old, songs: placed(old.songs, song, place) }), async () => {
      await store.addTo(id, song); // nothing happens if it is still there
      await store.move(id, song.key, place);
    });
    setDone({ said: PLAYLIST.moved(song.title, place + 1, songsNow().length) });
  };

  /** The last song that a tap has moved, and the one that has come under the thumb by it */
  const thumb = useRef({ moved: "", under: "", by: 0, until: 0 });
  const step = useCallback((tapped: Kept, by: -1 | 1, all: boolean) => {
    const songs = songsNow();
    const { moved, under, by: before, until } = thumb.current;
    const again = Date.now() < until && by === before && tapped.key === under;
    const song = (again && songs.find(({ key }) => key === moved)) || tapped;
    const from = placeOf(songs, song.key);
    thumb.current = { moved: song.key, under: again ? under : (songs[from + by]?.key ?? ""), by, until: Date.now() + QUICK };
    move(song, !all ? from + by : by < 0 ? 0 : songs.length - 1);
  }, [move, songsNow]);

  const extra = useCallback((song: Kept) => [{ label: PLAYLIST.takeOut, icon: "close" as const, onPress: () => takeOut(song) }], [takeOut]);
  const marked = editing && !done?.out ? done?.back?.song.key : undefined;
  const count = list?.songs.length ?? 0;
  const row = useCallback((song: Kept, place: number) => <EditRow song={song} place={place} last={place === count - 1} marked={song.key === marked} step={step} takeOut={takeOut} />, [count, marked, step, takeOut]);

  const foot = list ? (near: boolean) => <SuggestedSongs playlist={id} songs={list.songs} near={near} /> : undefined;

  if (list === null) return <Screen title={WORDS.playlist} back><Nothing text={PLAYLIST.lost} way={PLAYLIST.toLibrary} onPress={toLibrary} /></Screen>;

  const wall = wallOf(id);
  const rename = async (name: string) => {
    open(null);
    follow((old) => ({ ...old, playlist: { ...old.playlist, name } }), () => store.renamePlaylist(id, name));
  };
  const remove = () => {
    if (leaving.current) return; // a second tap
    leaving.current = true;
    open(null);
    store.deletePlaylist(id).then(toLibrary, () => {
      leaving.current = false;
      setDone({ said: PLAYLIST.failed });
    });
  };

  return (
    <Screen title="" back head="wall" wall={wall} scroll={false}>
      <SavedSongs title={list?.playlist.name ?? ""} wall={wall} songs={list?.songs} from="playlist" empty={PLAYLIST.empty} play extra={extra} row={editing ? row : undefined} foot={foot}>
        {!list ? null : editing ? (
          <>
            <Button kind="wall" wall={wall} icon="edit" label={PLAYLIST.rename} onPress={() => open("name")} style={FOOT} />
            <Button kind="wall" wall={wall} icon="delete" label={PLAYLIST.delete} onPress={() => open("delete")} style={FOOT} />
          </>
        ) : (
          <>
            <Button kind="wall" wall={wall} icon="edit" label={PLAYLIST.edit} onPress={() => { edit(true); setDone(null); }} style={FOOT} />
            <ShareList name={list.playlist.name} songs={list.songs} wall={wall} style={FOOT} />
          </>
        )}
      </SavedSongs>
      {(editing || done) && (
        <Bar said={done?.said ?? (count > 1 ? PLAYLIST.how : "")} close={editing ? WORDS.done : WORDS.close} onClose={() => { edit(false); setDone(null); }}>
          {done?.back && <Button kind="quiet" label={PLAYLIST.undo} onPress={() => done.back && undo(done.back)} />}
        </Bar>
      )}
      {list && panel === "name" && <PlaylistName title={PLAYLIST.rename} of={list.playlist} save={rename} onClose={() => open(null)} />}
      {list && panel === "delete" && <Sure title={PLAYLIST.deleteQuestion} text={PLAYLIST.deleteText(list.playlist.name)} yes={PLAYLIST.delete} onYes={remove} onClose={() => open(null)} />}
    </Screen>
  );
}

/** Near the thumb and always in sight: what has just happened, "Undo", and the way out */
function Bar({ said, close, onClose, children }: { said: string; close: string; onClose: () => void; children?: ReactNode }) {
  const theme = useTheme();
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "flex-end", gap: 8, paddingHorizontal: PAD, paddingVertical: 8, borderTopWidth: 2, borderColor: theme.text, backgroundColor: theme.card }}>
      <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 150 }}><Told>{said}</Told></View>
      {children}
      <Button label={close} onPress={onClose} />
    </View>
  );
}

interface EditRowProps { song: Kept; place: number; last: boolean; /** The song that has just moved */ marked: boolean; step: (song: Kept, by: -1 | 1, all: boolean) => void; takeOut: (song: Kept) => void }

/** A song in the mode "Edit": its number on its wall, and three buttons. With large text they get a line of their own */
const EditRow = memo(function EditRow({ song, place, last, marked, step, takeOut }: EditRowProps) {
  const theme = useTheme();
  const { wall, facts } = useFacts(song);
  const grown = useGrow();
  const { title } = song;
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", minHeight: 64, paddingLeft: PAD, paddingRight: 4, borderBottomWidth: 1, borderColor: theme.line, backgroundColor: marked ? theme.soft : "transparent" }}>
      <View accessible accessibilityLabel={[place + 1, title, ...facts].join(", ")} style={{ flexDirection: "row", alignItems: "center", gap: 10, flexGrow: 1, flexShrink: 1, flexBasis: 46 + 130 * grown, paddingVertical: 8 }}>
        <View style={{ width: 36, height: 36, borderRadius: ROUND, alignItems: "center", justifyContent: "center", backgroundColor: theme.wall(wall) }}>
          <Text allowFontScaling={false} style={{ color: theme.onWall, fontFamily: "Anek-75", fontSize: 18, includeFontPadding: false }}>{place + 1}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Body style={{ fontWeight: "700" }}>{title}</Body>
          {facts.length > 0 && <Quiet>{inRow(facts)}</Quiet>}
        </View>
      </View>
      <View style={{ flexDirection: "row", marginLeft: "auto" }}>
        <Arrow icon="up" label={PLAYLIST.up(title)} far={PLAYLIST.toTop} disabled={place === 0} onPress={(all) => step(song, -1, all)} />
        <Arrow icon="down" label={PLAYLIST.down(title)} far={PLAYLIST.toEnd} disabled={last} onPress={(all) => step(song, 1, all)} />
        <IconButton icon="close" label={PLAYLIST.out(title)} onPress={() => takeOut(song)} />
      </View>
    </View>
  );
});

/** One place up or down. Held, it goes all the way. A screen reader finds that among the actions of the button */
function Arrow({ icon, label, far, disabled, onPress }: { icon: "up" | "down"; label: string; far: string; disabled: boolean; onPress: (all: boolean) => void }) {
  const theme = useTheme();
  const grow = Math.min(useGrow(), LARGEST);
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={() => onPress(false)} onLongPress={() => onPress(true)}
      accessibilityActions={disabled ? [] : [{ name: "far", label: far }]} onAccessibilityAction={({ nativeEvent }) => { if (nativeEvent.actionName === "far") onPress(true); }}
      style={({ pressed }) => ({
        width: TARGET, height: TARGET, alignItems: "center", justifyContent: "center", borderRadius: ROUND, borderWidth: disabled ? 1 : 3, borderStyle: disabled ? "dashed" : "solid",
        borderColor: pressed || disabled ? theme.quiet : "transparent",
      })}
    >
      <Icon name={icon} size={24 * grow} colour={disabled ? theme.quiet : theme.text} />
    </Pressable>
  );
}

/** The panel for the name of a playlist: of a new one, or another name for `of`. save closes it, and may fail */
export function PlaylistName({ title, of, save, onClose }: { title: string; of?: Playlist | undefined; save: (name: string) => Promise<unknown>; onClose: () => void }) {
  const theme = useTheme();
  const { store } = useApp();
  const [typed, type] = useState(of?.name ?? "");
  const [others, setOthers] = useState<string[]>([]);
  const [failed, fail] = useState(false);
  const input = useRef<TextInputInstance>(null);
  const saving = useRef(false);
  const own = of?.id;

  useEffect(() => {
    store.playlists().then((all) => setOthers(all.filter(({ id }) => id !== own).map(({ name }) => name.toLowerCase())), () => {});
  }, [own, store]);
  // Not autoFocus: that comes before the panel is in front, and then Android keeps its keyboard closed
  useEffect(() => {
    const soon = setTimeout(() => input.current?.focus(), 100);
    return () => clearTimeout(soon);
  }, []);

  // Spaces alone are no name. Cut between characters, so that a sign like 🎵 at the end stays whole
  const name = [...typed.replace(/\s+/g, " ").trim()].slice(0, LONGEST).join("");
  const done = () => {
    if (!name || saving.current) return; // two quick taps make one playlist
    saving.current = true;
    save(name).catch(() => {
      saving.current = false;
      fail(true);
    });
  };

  return (
    <Panel title={title} onClose={onClose}>
      <View style={{ paddingHorizontal: PAD, gap: 8 }}>
        <Body style={{ fontWeight: "600" }}>{PLAYLIST.name}</Body>
        <TextInput
          ref={input} accessibilityLabel={PLAYLIST.name} value={typed} onChangeText={type} placeholder={PLAYLIST.example} placeholderTextColor={theme.quiet}
          maxLength={LONGEST} returnKeyType="done" onSubmitEditing={done} maxFontSizeMultiplier={GROW}
          style={{ minHeight: TARGET + 4, paddingHorizontal: 12, borderWidth: 2, borderColor: theme.text, borderRadius: ROUND, backgroundColor: theme.card, color: theme.text, fontSize: 16 }}
        />
        <Told>{failed ? PLAYLIST.failed : others.includes(name.toLowerCase()) ? PLAYLIST.twice : ""}</Told>
        <Button kind="yellow" label={PLAYLIST.save} disabled={!name} onPress={done} />
      </View>
    </Panel>
  );
}
