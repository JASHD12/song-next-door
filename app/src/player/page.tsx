// The player: one house over the whole screen. The title is painted on its wall, the song plays behind the door, and the queue is the street beyond.
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useMemo, useRef, useState } from "react";
import { AccessibilityInfo, FlatList, type GestureResponderEvent, Pressable, Text, useWindowDimensions, View } from "react-native";
import { useApp } from "../app-context.tsx";
import type { ArtistSong, Kept, Playing } from "../contracts.ts";
import { openSong } from "../go.ts";
import { AddToPlaylist } from "../parts/add.tsx";
import { Button, IconButton } from "../parts/button.tsx";
import { SongMenu } from "../parts/menu.tsx";
import { wallsOf } from "../parts/paint.ts";
import { Panel } from "../parts/panel.tsx";
import { useEdges } from "../parts/screen.tsx";
import { ROOM, Sign } from "../parts/sign.tsx";
import { useOnce } from "../parts/taps.ts";
import { BIG, GAP, GROW, PAD, ROUND, TARGET, useGrow, useTheme, wallOf } from "../parts/theme.ts";
import { Tile } from "../parts/tile.tsx";
import { Body, Heading, Quiet } from "../parts/words.tsx";
import { PANELS, PLAYER, WORDS } from "../texts.ts";
import { arch, clock, Door, Heart, keyOf, Picture, press, useKept, usePlayer, useTime, useWide } from "./parts.tsx";

/** So wide is what stands on the wall, at most */
const WIDEST = 560;
/** The row with the button that closes the player */
const HEAD = 56;
/** What stands under the title, down to the foot of the house, takes about so much. It is measured as soon as it is drawn */
const BELOW = 296;
/** So much of the queue looks in from below: it shows that the page goes on */
const PEEK = 50;
/** A step of the screen reader in the bar, in seconds */
const STEP = 10;

/** For the screen reader, after a tap whose result it would not notice */
const say = (text: string) => AccessibilityInfo.announceForAccessibility(text);
const close = () => { if (router.canGoBack()) router.back(); else router.replace("/"); };

export function PlayerPage() {
  const { on, now } = usePlayer();
  return on && now ? <House now={now} /> : <Nothing />;
}

/** Nothing was started yet, or the song that was on has left the catalogue */
function Nothing() {
  useEffect(() => {
    const ready = setTimeout(close, 0); // a link can lead here before the router knows where Back goes
    return () => clearTimeout(ready);
  }, []);
  return null;
}

function House({ now }: { now: Playing }) {
  const { artists, songs } = useApp();
  const theme = useTheme();
  const edges = useEdges();
  const player = usePlayer();
  const kept = useKept(now);
  const { width, height } = useWindowDimensions();
  const [high, setHigh] = useState(height - edges.top - edges.bottom - HEAD);
  const [below, setBelow] = useState(BELOW);
  /** The panel that is open, and the song for which it was opened: by now another one may play */
  const [open, setOpen] = useState<{ panel: "menu" | "add" | "sleep"; song: Kept } | null>(null);
  const { queue } = player;
  /** One for the whole queue: after a tap the songs move up, and the second half of a double tap would hit another one */
  const once = useOnce();
  const [wall = 0] = wallsOf([now.key], songs.lib);
  const show = (panel: "menu" | "add" | "sleep") => () => setOpen({ panel, song: kept });
  const shut = () => setOpen(null);
  /** A song may wait twice, and a long queue is asked for its names often */
  const names = useMemo(() => {
    const times = new Map<string, number>();
    return queue.map(({ id }) => {
      times.set(id, (times.get(id) ?? 0) + 1);
      return `${id} ${times.get(id)}`;
    });
  }, [queue]);

  const by = [now.artist, artists.of(now.key)?.explicit && WORDS.explicit].filter(Boolean).join(" · ");
  /** On a tablet the wall is as wide as the screen, but not what stands on it */
  const middle = { width: "100%", maxWidth: WIDEST, alignSelf: "center", paddingHorizontal: PAD } as const;
  /** Height of the wall, so that the queue looks in from below, above the bar of the phone */
  const first = high - PEEK - edges.bottom;
  /** Room for the cover and the title: across, and down */
  const across = Math.min(width, WIDEST) - 2 * PAD;
  const down = first - below;
  return (
    <View onAccessibilityEscape={close} style={[{ flex: 1, paddingTop: edges.top }, wallOf(theme, wall)]}>
      <StatusBar style={theme.dark ? "light" : "dark"} />
      <View style={{ minHeight: HEAD, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 4 }}>
        <IconButton icon="down" label={PLAYER.close} colour={theme.onWall} onPress={close} />
        <Text maxFontSizeMultiplier={GROW} style={{ flexShrink: 1, color: theme.onWall, fontSize: 15, fontWeight: "600" }}>{PLAYER.now}</Text>
        <IconButton icon="menu" label={PANELS.moreFor(now.title)} colour={theme.onWall} onPress={show("menu")} />
      </View>
      <FlatList
        data={queue} keyExtractor={({ id }, place) => names[place] ?? id}
        renderItem={({ item, index }) => <Next song={item} place={index} last={index === queue.length - 1} once={once} />}
        onLayout={({ nativeEvent }) => setHigh(nativeEvent.layout.height)} bounces={false} overScrollMode="never"
        ListHeaderComponent={
          <>
            <View style={{ minHeight: first }}>
              <View style={[middle, { flexGrow: 1, justifyContent: "center", gap: 14, paddingBottom: 4 }]}>
                {now.cover !== "" && <Picture title={now.title} cover={now.cover} wall={wall} size={Math.max(150, Math.min(across, down - 0.2 * across))} style={{ alignSelf: "center" }} />}
                <Sign title={now.title} width={across} room={now.cover ? ROOM.song : Math.max(0.4, Math.min(1, down / across))} colour={theme.onWall} />
              </View>
              <View onLayout={({ nativeEvent }) => setBelow(nativeEvent.layout.height)}>
                <View style={middle}>
                  <Pressable accessibilityRole="link" accessibilityLabel={by} accessibilityHint={PLAYER.aboutOf(now.title)} onPress={() => openSong(now.key, "list")} style={{ alignSelf: "flex-start", minHeight: TARGET, justifyContent: "center" }}>
                    <Text maxFontSizeMultiplier={GROW} style={{ color: theme.onWall, fontSize: 18, lineHeight: 24, textDecorationLine: "underline" }}>{by}</Text>
                  </Pressable>
                  {now.error !== "" && (
                    <View style={{ gap: 10, marginBottom: 4, padding: 12, borderRadius: ROUND, backgroundColor: theme.card }}>
                      <Body accessibilityRole="alert" accessibilityLiveRegion="polite">{now.error}</Body>
                      <Button label={WORDS.tryAgain} onPress={() => player.retry()} />
                    </View>
                  )}
                  <Bar wall={wall} />
                </View>
                <Controls now={now} wall={wall} />
                <Foot now={now} wall={wall} onAdd={show("add")} onSleep={show("sleep")} />
              </View>
            </View>
            <View style={{ gap: 6, paddingHorizontal: PAD, paddingTop: 16, paddingBottom: 10, borderTopLeftRadius: BIG, borderTopRightRadius: BIG, backgroundColor: theme.page }}>
              <Heading level={2}>{PLAYER.queue}</Heading>
              {!queue.length && <Quiet>{PLAYER.empty}</Quiet>}
            </View>
          </>
        }
        ListFooterComponent={<View style={{ height: edges.bottom + PAD, backgroundColor: theme.page }} />}
      />
      {open?.panel === "menu" && <SongMenu song={open.song} onClose={shut} extra={[{ label: PLAYER.about, onPress: () => openSong(open.song.key, "list") }]} />}
      {open?.panel === "add" && <AddToPlaylist song={open.song} onClose={shut} />}
      {open?.panel === "sleep" && <Sleep wall={wall} onClose={shut} />}
    </View>
  );
}

/** Moves in the song: with a finger, or in steps with a screen reader. It alone is drawn as often as the time changes */
function Bar({ wall }: { wall: number }) {
  const { player } = useApp();
  const theme = useTheme();
  const { at, length } = useTime();
  /** Where the finger is, as long as it is down. The song moves when it is lifted */
  const [held, setHeld] = useState<number | null>(null);
  const line = useRef({ left: 0, width: 1 });
  const shown = held ?? at;
  const under = ({ nativeEvent }: GestureResponderEvent) => length * Math.max(0, Math.min(1, (nativeEvent.pageX - line.current.left) / line.current.width));
  const step = (by: number) => player.seek(Math.max(0, Math.min(length, at + by)));
  const part = `${length ? (100 * shown) / length : 0}%` as const;
  const small = { color: theme.onWall, fontSize: 14, lineHeight: 18, fontVariant: ["tabular-nums" as const] };
  return (
    <View>
      <View
        accessible accessibilityRole="adjustable" accessibilityLabel={PLAYER.place}
        accessibilityValue={{ min: 0, max: Math.round(length), now: Math.round(shown), text: PLAYER.of(PLAYER.time(shown), length ? PLAYER.time(length) : "") }}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]} onAccessibilityAction={({ nativeEvent }) => step(nativeEvent.actionName === "increment" ? STEP : -STEP)}
        onLayout={({ nativeEvent }) => { line.current.width = nativeEvent.layout.width || 1; }}
        onStartShouldSetResponder={() => length > 0} onResponderTerminationRequest={() => false}
        onResponderGrant={(event) => {
          line.current.left = event.nativeEvent.pageX - event.nativeEvent.locationX;
          setHeld(under(event));
          return true; // the page must not scroll under the finger
        }}
        onResponderMove={(event) => setHeld(under(event))}
        onResponderRelease={(event) => { player.seek(under(event)); setHeld(null); }}
        onResponderTerminate={() => setHeld(null)}
        style={{ height: TARGET, justifyContent: "center" }}
      >
        <View style={{ height: 8, borderRadius: 4, backgroundColor: theme.foot(wall), pointerEvents: "none" }}>
          <View testID="played" style={{ width: part, height: 8, borderRadius: 4, backgroundColor: theme.onWall }} />
        </View>
        <View style={[arch(20, 26), { position: "absolute", left: part, top: 7, marginLeft: -10, backgroundColor: theme.onWall, pointerEvents: "none" }]} />
      </View>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ flexDirection: "row", justifyContent: "space-between", marginTop: -8 }}>
        <Text maxFontSizeMultiplier={GROW} style={small}>{clock(shown)}</Text>
        <Text maxFontSizeMultiplier={GROW} style={small}>{length ? clock(length) : ""}</Text>
      </View>
    </View>
  );
}

const AFTER = { none: "all", all: "single", single: "none" } as const;

/** The door stands in the middle */
function Controls({ now, wall }: { now: Playing; wall: number }) {
  const { onWall } = useTheme();
  const player = usePlayer();
  const { queue, shuffled, repeat } = player;
  const higher = { marginBottom: 20 }; // than the foot of the door
  const turn = () => {
    player.setRepeat(AFTER[repeat]);
    say(PLAYER.repeats[AFTER[repeat]]);
  };
  return (
    <View style={{ width: "100%", maxWidth: 440, alignSelf: "center", flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", paddingHorizontal: 10, paddingTop: 10 }}>
      <IconButton icon="shuffle" label={PLAYER.shuffle} selected={shuffled} colour={onWall} onPress={() => player.shuffle(!shuffled)} style={higher} />
      <IconButton icon="previous" label={PLAYER.previous} size={32} colour={onWall} onPress={() => player.previous()} style={higher} />
      <Door playing={now.playing} waiting={now.waiting} onPress={() => press(player)} />
      <IconButton icon="next" label={PLAYER.next} size={32} colour={onWall} disabled={!queue.length && repeat !== "all"} onPress={() => player.next()} style={higher} />
      <IconButton icon={repeat === "single" ? "repeat-one" : "repeat"} label={PLAYER.repeat[repeat]} selected={repeat !== "none"} colour={onWall} onPress={turn} style={higher} />
    </View>
  );
}

function Foot({ now, wall, onAdd, onSleep }: { now: Playing; wall: number; onAdd: () => void; onSleep: () => void }) {
  const { sleep } = usePlayer();
  const kept = useKept(now);
  const wide = useWide();
  return (
    <View style={{ width: "100%", maxWidth: WIDEST, alignSelf: "center", flexDirection: "row", flexWrap: "wrap", gap: GAP, paddingHorizontal: PAD, paddingTop: 18, paddingBottom: 12 }}>
      <Heart song={kept} wall={wall} />
      <Button kind="wall" wall={wall} icon="plus" label={WORDS.addToPlaylist} says={PANELS.addOf(now.title)} onPress={onAdd} style={wide} />
      <Button
        kind="wall" wall={wall} icon="sleep" selected={sleep !== null} onPress={onSleep} style={wide}
        label={sleep === null ? PLAYER.sleep : PLAYER.leftShort(sleep)} says={sleep === null ? PLAYER.sleep : `${PLAYER.sleep}. ${PLAYER.left(sleep)}`}
      />
    </View>
  );
}

function Sleep({ wall, onClose }: { wall: number; onClose: () => void }) {
  const player = usePlayer();
  const { sleep } = player;
  const choose = (after: number | "song" | null) => () => {
    player.setSleep(after);
    say(after === null ? PLAYER.sleepOff : PLAYER.left(after));
    onClose();
  };
  return (
    <Panel title={PLAYER.sleep} wall={wall} onClose={onClose}>
      <View style={{ gap: 10, padding: PAD }}>
        <Body>{sleep === null ? PLAYER.sleepText : PLAYER.left(sleep)}</Body>
        {[15, 30, 45, 60].map((after) => <Button key={after} label={PLAYER.minutes(after)} onPress={choose(after)} />)}
        <Button label={PLAYER.end} selected={sleep === "song"} onPress={choose("song")} />
        <Button label={PLAYER.off} selected={sleep === null} onPress={choose(null)} />
      </View>
    </Panel>
  );
}

/** A song in the queue. A tap plays it now, and those after it stay in line */
function Next({ song, place, last, once }: { song: ArtistSong; place: number; last: boolean; once: ReturnType<typeof useOnce> }) {
  const { artists, player, songs } = useApp();
  const theme = useTheme();
  const { title } = song;
  const cover = artists.cover(song);
  const artist = [song.artists.join(", "), song.explicit && WORDS.explicit].filter(Boolean).join(" · ");
  const [wall = 0] = wallsOf([keyOf(song)], songs.lib);
  /** Large letters need the room of the picture */
  const small = useGrow() < 1.4;
  const move = (to: number) => () => once(to < place ? "up" : "down", () => { player.move(place, to); say(PLAYER.moved(title, to + 1)); });
  const nothing = <View style={{ width: TARGET }} />; // keeps the buttons of all rows in line
  return (
    <View style={{ flexDirection: "row", alignItems: "center", paddingRight: 4, backgroundColor: theme.page }}>
      <Pressable
        accessibilityRole="button" accessibilityLabel={PLAYER.playThis(PLAYER.by(title, artist))} onPress={() => once("play", () => player.jump(place))}
        style={({ pressed }) => ({ flex: 1, flexDirection: "row", alignItems: "center", gap: 12, minHeight: 60, paddingLeft: PAD, paddingVertical: 6, backgroundColor: pressed ? theme.soft : "transparent" })}
      >
        {small && (cover ? <Picture title={title} cover={cover} wall={wall} size={TARGET} /> : <Tile title={title} wall={wall} />)}
        <View style={{ flex: 1 }}>
          <Body style={{ fontWeight: "600" }}>{title}</Body>
          <Quiet>{artist}</Quiet>
        </View>
      </Pressable>
      {place > 0 ? <IconButton icon="up" label={PLAYER.up(title)} size={22} colour={theme.quiet} onPress={move(place - 1)} /> : nothing}
      {last ? nothing : <IconButton icon="down" label={PLAYER.down(title)} size={22} colour={theme.quiet} onPress={move(place + 1)} />}
      <IconButton icon="close" label={PLAYER.remove(title)} size={22} colour={theme.quiet} onPress={() => once("remove", () => { player.takeOut(place); say(PLAYER.removed(title)); })} />
    </View>
  );
}
