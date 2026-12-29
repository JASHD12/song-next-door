// "Add to playlist": every playlist with a tick where the song already is, and a new one.
import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, StyleSheet, Text, TextInput, View } from "react-native";
import { useApp } from "../app-context.tsx";
import type { Kept, Playlist } from "../contracts.ts";
import { PANELS, WORDS } from "../texts.ts";
import { Button } from "./button.tsx";
import { Line } from "./line.tsx";
import { wallsOf } from "./paint.ts";
import { Panel } from "./panel.tsx";
import { useOnce } from "./taps.ts";
import { GROW, PAD, ROUND, TARGET, useTheme } from "./theme.ts";
import { artOf, Tile } from "./tile.tsx";
import { Body, Quiet } from "./words.tsx";

/** How long the name of a playlist may be */
const LONGEST = 100;

export function AddToPlaylist({ song, onClose }: { song: Kept; onClose: () => void }) {
  const { songs } = useApp();
  return <Panel title={WORDS.addToPlaylist} wall={wallsOf([song], songs.lib)[0]} onClose={onClose}><Playlists song={song} /></Panel>;
}

interface Entry { list: Playlist; /** Is the song in it? */ has: boolean }

/** What stands on that panel. The menu of a song shows it on its own one */
export function Playlists({ song }: { song: Kept }) {
  const { songs, store } = useApp();
  const once = useOnce();
  /** null until the store has answered */
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [problem, setProblem] = useState("");
  const [naming, setNaming] = useState(false);
  const self = useRef({ load: () => {} }).current;

  useEffect(() => {
    let newest = 0;
    self.load = () => {
      const mine = ++newest;
      const ask = async () => Promise.all((await store.playlists()).map(async (list) => ({ list, has: (await store.playlist(list.id))?.songs.some(({ key }) => key === song.key) ?? false })));
      ask().then((now) => { if (mine === newest) setEntries(now); }, () => { if (mine === newest) setEntries((before) => before ?? []); });
    };
    self.load();
    const stop = store.watch(() => self.load());
    return () => {
      newest = -1;
      stop();
    };
  }, [store, song.key, self]);

  const did = (words: string) => {
    setProblem("");
    AccessibilityInfo.announceForAccessibility(words);
  };
  const failed = () => {
    setProblem(PANELS.failed);
    self.load();
  };
  const tap = ({ list: { id, name }, has }: Entry) => once(`list ${id}`, () => {
    // The tick changes with the tap. What the store says then counts
    setEntries((before) => before?.map((entry) => (entry.list.id === id ? { list: { ...entry.list, count: entry.list.count + (has ? -1 : 1) }, has: !has } : entry)) ?? null);
    (has ? store.takeOut(id, song.key) : store.addTo(id, song)).then(() => did(has ? PANELS.takenOut(name) : PANELS.added(name)), failed);
  });
  const make = async (name: string) => {
    if (entries?.some(({ list }) => list.name.toLowerCase() === name.toLowerCase())) return setProblem(PANELS.twice);
    try {
      await store.addTo(await store.makePlaylist(name), song);
      setNaming(false);
      did(PANELS.added(name));
    } catch {
      failed();
    }
  };

  return (
    <View>
      <View style={styles.song}>
        <Tile {...artOf(song)} wall={wallsOf([song], songs.lib)[0] ?? 0} />
        <View style={styles.words}>
          <Body style={{ fontWeight: "700" }}>{song.title}</Body>
          {song.singers[0] && <Quiet>{song.singers[0]}</Quiet>}
        </View>
      </View>
      {entries && (naming || !entries.length ? <NewPlaylist onName={make} onChange={() => setProblem("")} /> : <Button icon="plus" label={PANELS.newPlaylist} style={styles.new} onPress={() => setNaming(true)} />)}
      {problem !== "" && <Body accessibilityRole="alert" accessibilityLiveRegion="assertive" style={styles.problem}>{problem}</Body>}
      {entries?.map((entry) => <Line key={entry.list.id} checked={entry.has} label={entry.list.name} below={WORDS.songs(entry.list.count)} onPress={() => tap(entry)} />)}
    </View>
  );
}

/** The field for the name. onName gets one line, without empty room around it, and only once at a time */
function NewPlaylist({ onName, onChange }: { onName: (name: string) => Promise<void>; onChange: () => void }) {
  const theme = useTheme();
  const [text, setText] = useState("");
  const busy = useRef(false);
  const name = text.replace(/\s+/g, " ").trim();
  const done = () => {
    if (!name || busy.current) return;
    busy.current = true;
    void onName(name).finally(() => { busy.current = false; });
  };
  return (
    <View style={styles.naming}>
      <Text maxFontSizeMultiplier={GROW} style={[styles.label, { color: theme.text }]}>{PANELS.newPlaylist}</Text>
      <TextInput
        accessibilityLabel={PANELS.nameOfNew} autoFocus maxFontSizeMultiplier={GROW} maxLength={LONGEST} onChangeText={(now) => { setText(now); onChange(); }} onSubmitEditing={done} placeholder={PANELS.example}
        placeholderTextColor={theme.quiet} returnKeyType="done" submitBehavior="submit" value={text} style={[styles.field, { color: theme.text, borderColor: theme.edge, backgroundColor: theme.card }]}
      />
      <Button kind="yellow" label={PANELS.make} disabled={!name} onPress={done} />
    </View>
  );
}

const styles = StyleSheet.create({
  song: { flexDirection: "row", alignItems: "center", gap: 12, padding: PAD },
  words: { flex: 1 },
  new: { marginHorizontal: PAD, marginBottom: PAD },
  naming: { paddingHorizontal: PAD, paddingBottom: PAD, gap: 10 },
  label: { fontSize: 16, lineHeight: 22, fontWeight: "700" },
  field: { minHeight: TARGET + 4, borderWidth: 1, borderRadius: ROUND, paddingHorizontal: 12, paddingVertical: 10, fontSize: 17 },
  problem: { paddingHorizontal: PAD, paddingBottom: PAD, fontWeight: "600" },
});
