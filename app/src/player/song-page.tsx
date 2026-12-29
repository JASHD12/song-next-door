// The page of an artist song. It plays in full here, so it has no clip, no badge and no way to another music app.
import { useEffect, useState } from "react";
import { Linking, View } from "react-native";
import { useApp, useWatch } from "../app-context.tsx";
import type { ArtistSong, Kept } from "../contracts.ts";
import { LANGUAGES } from "../data.ts";
import { openSong } from "../go.ts";
import { AddToPlaylist } from "../parts/add.tsx";
import { Button } from "../parts/button.tsx";
import { wallsOf } from "../parts/paint.ts";
import { inRow, SongRow } from "../parts/row.tsx";
import { Screen } from "../parts/screen.tsx";
import { ROOM, Sign } from "../parts/sign.tsx";
import { useOnce } from "../parts/taps.ts";
import { GAP, headOf, PAD, useTheme } from "../parts/theme.ts";
import { Body, Heading, Quiet } from "../parts/words.tsx";
import { MAIL } from "../settings.ts";
import { languageName } from "../shared.ts";
import { PANELS, PLAYER, WORDS } from "../texts.ts";
import { clock, Heart, keyOf, Picture, tapSong, usePart, usePlayer, useWide } from "./parts.tsx";

export function ArtistSongPage({ id }: { id: string }) {
  const { artists } = useApp();
  const { on } = usePlayer();
  useWatch(artists);
  const song = on ? artists.of(`o:${id}`) : undefined;
  return song ? <Here key={id} song={song} /> : <Gone key={id} id={id} />;
}

function Here({ song }: { song: ArtistSong }) {
  const { artists, share, site, songs } = useApp();
  useWatch(songs); // the names of the rarer languages come with the songs
  const theme = useTheme();
  const player = usePlayer();
  const { now } = player;
  const key = keyOf(song);
  const kept = artists.kept(song);
  const wide = useWide();
  const once = useOnce();
  const [adding, setAdding] = useState(false);
  const [wall = 0] = wallsOf([key], songs.lib);
  const words = { color: theme.onWall };

  const language = songs.lib ? languageName(songs.lib, song.language) : LANGUAGES.find(([code]) => code === song.language)?.[1];
  const facts = [...song.artists, song.year ? String(song.year) : "", language, song.explicit ? WORDS.explicit : ""].filter((fact) => fact !== undefined).filter(Boolean);
  /** More songs by each of its artists. A song of two of them stands with the first */
  const seen = new Set([song.id]);
  const more = song.artists.map((artist) => {
    const theirs = artists.songs.filter((other) => other.artists.includes(artist) && !seen.has(other.id));
    for (const other of theirs) seen.add(other.id);
    return { artist, theirs };
  }).filter(({ theirs }) => theirs.length);

  const here = now?.key === key ? now : null;
  const play = () => once(key, () => tapSong(player, [key, ...more.flatMap(({ theirs }) => theirs.map(keyOf))], key));
  return (
    <Screen title="" back head="wall" wall={wall}>
      <View style={[{ gap: 12, paddingHorizontal: PAD, paddingBottom: PAD }, headOf(theme, wall)]}>
        <View style={{ gap: 8 }}>
          <Sign title={song.title} room={ROOM.next} colour={theme.onWall} />
          <Body style={words}>{inRow(facts)}</Body>
          <View style={{ flexDirection: "row", gap: 12, marginTop: 4 }}>
            <Picture title={song.title} cover={artists.cover(song)} wall={wall} size={116} />
            <View style={{ flex: 1, gap: 8 }}>
              <Button kind="yellow" wall={wall} icon={here?.playing ? "pause" : "play"} busy={here?.waiting} label={here?.playing ? WORDS.pause : WORDS.play} onPress={play} />
              <Quiet accessibilityLiveRegion="polite" style={words}>{here?.error || PLAYER.full(clock(song.seconds))}</Quiet>
            </View>
          </View>
        </View>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: GAP }}>
          <Heart song={kept} wall={wall} />
          <Button kind="wall" wall={wall} icon="plus" label={WORDS.addToPlaylist} says={PANELS.addOf(song.title)} onPress={() => setAdding(true)} style={wide} />
          {site !== "" && <Button kind="wall" wall={wall} icon="share" label={WORDS.share} says={PANELS.shareOf(song.title)} onPress={() => share(kept)} style={wide} />}
        </View>
      </View>
      {MAIL !== "" && <Report song={song} />}
      {more.map(({ artist, theirs }) => (
        <View key={artist}>
          <Heading level={2} style={{ paddingHorizontal: PAD, paddingTop: 24, paddingBottom: 8 }}>{PLAYER.moreBy(artist)}</Heading>
          {theirs.map((other) => (
            <SongRow
              key={other.id} song={artists.kept(other)} facts={[other.artists.join(", "), other.year ? String(other.year) : ""].filter(Boolean)} wall={wallsOf([keyOf(other)], songs.lib)[0] ?? 0}
              onPress={() => once(keyOf(other), () => tapSong(player, theirs.map(keyOf), keyOf(other)))} extra={[{ label: PLAYER.about, onPress: () => openSong(keyOf(other), "list") }]}
            />
          ))}
        </View>
      ))}
      {adding && <AddToPlaylist song={kept} onClose={() => setAdding(false)} />}
    </Screen>
  );
}

/** Indian law gives 36 hours after a complaint, so it goes to a mailbox that is made for it, with the song's id. Section 9.3 of HANDOVER-APP.md */
function Report({ song: { id, title, artists } }: { song: ArtistSong }) {
  const [noMail, setNoMail] = useState(false);
  const write = () => {
    const [subject, body] = [`${PLAYER.report}: ${id}`, PLAYER.reportText(title, artists.join(", "), id)].map(encodeURIComponent);
    Linking.openURL(`mailto:${MAIL}?subject=${subject}&body=${body}`).catch(() => setNoMail(true));
  };
  return (
    <View style={{ alignItems: "flex-start", paddingTop: 6 }}>
      <Button kind="quiet" label={PLAYER.report} onPress={write} />
      {noMail && <Body selectable accessibilityLiveRegion="polite" style={{ paddingHorizontal: PAD }}>{PLAYER.noMail(MAIL, id)}</Body>}
    </View>
  );
}

/** A song that was taken away, or that this phone does not know yet. What the library still knows about it can be read, but nothing plays */
function Gone({ id }: { id: string }) {
  const { store } = useApp();
  const liked = usePart(store, () => store.isLiked(`o:${id}`));
  const [kept, setKept] = useState<Kept | null>(null);
  useEffect(() => {
    let here = true;
    store.find(`o:${id}`).then((song) => { if (here) setKept(song); }, () => { /* the library cannot be read: then only the sentence */ });
    return () => { here = false; };
  }, [store, id]);
  return (
    <Screen title={kept?.title ?? ""} back>
      <View style={{ alignItems: "flex-start", gap: 12, paddingHorizontal: PAD }}>
        {kept && kept.singers.length > 0 && <Body>{kept.singers.join(", ")}</Body>}
        <Body>{PLAYER.gone}</Body>
        {liked && <Button icon="heart-full" label={WORDS.liked} selected onPress={() => void store.unlike(`o:${id}`).catch(() => { /* the heart stays */ })} />}
      </View>
    </Screen>
  );
}
