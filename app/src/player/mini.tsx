// The mini-player above the tabs: the song that plays, on a wall of its colour. It is not there until the first artist song was started.
import { router } from "expo-router";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { useApp } from "../app-context.tsx";
import { Icon } from "../parts/icon.tsx";
import { wallsOf } from "../parts/paint.ts";
import { GROW, TARGET, useTheme } from "../parts/theme.ts";
import { IconButton } from "../parts/button.tsx";
import { PLAYER, WORDS } from "../texts.ts";
import { Picture, usePlayer, useTime } from "./parts.tsx";

export function MiniPlayer() {
  const { songs } = useApp();
  const theme = useTheme();
  const player = usePlayer();
  const { on, now, queue, repeat } = player;
  if (!on || !now) return null;
  const [wall = 0] = wallsOf([now.key], songs.lib);
  return (
    <View accessibilityLabel={PLAYER.now} style={{ backgroundColor: theme.wall(wall) }}>
      <Far wall={wall} />
      <View style={{ flexDirection: "row", alignItems: "center", paddingRight: 4 }}>
        <Pressable
          accessibilityRole="button" accessibilityLabel={PLAYER.open(PLAYER.by(now.title, now.artist))} onPress={() => router.navigate("/player")}
          style={({ pressed }) => ({ flex: 1, flexDirection: "row", alignItems: "center", gap: 10, minHeight: 62, paddingLeft: 7, backgroundColor: pressed ? theme.foot(wall) : "transparent" })}
        >
          <Picture title={now.title} cover={now.cover} wall={wall} size={TARGET} />
          <View style={{ flex: 1, paddingVertical: 7 }}>
            {/* The whole title is one tap away, and the screen reader says it here already */}
            <Text numberOfLines={2} maxFontSizeMultiplier={GROW} style={{ color: theme.onWall, fontSize: 15, lineHeight: 19, fontWeight: "700" }}>{now.title}</Text>
            <Text numberOfLines={now.error ? undefined : 1} maxFontSizeMultiplier={GROW} accessibilityLiveRegion="polite" style={{ color: theme.onWall, fontSize: 13, lineHeight: 17 }}>{now.error || now.artist}</Text>
          </View>
        </Pressable>
        <Pressable
          accessibilityRole="button" accessibilityLabel={now.error ? WORDS.tryAgain : now.playing ? WORDS.pause : WORDS.play} accessibilityState={{ busy: now.waiting }}
          onPress={() => (now.error ? player.retry() : player.toggle())}
          style={({ pressed }) => ({ width: 54, height: 54, alignItems: "center", justifyContent: "center", backgroundColor: pressed ? theme.foot(wall) : "transparent" })}
        >
          {now.waiting ? <ActivityIndicator size={26} color={theme.onWall} /> : <Icon name={now.playing ? "pause" : "play"} size={28} colour={theme.onWall} />}
        </Pressable>
        <IconButton icon="next" label={PLAYER.next} colour={theme.onWall} disabled={!queue.length && repeat !== "all"} onPress={() => player.next()} />
      </View>
    </View>
  );
}

/** How far the song is. A line alone, so that nothing else is drawn twice a second */
function Far({ wall }: { wall: number }) {
  const theme = useTheme();
  const { at, length } = useTime();
  return (
    <View style={{ height: 3, backgroundColor: theme.foot(wall) }}>
      <View testID="far" style={{ height: 3, width: `${length ? (100 * at) / length : 0}%`, backgroundColor: theme.onWall }} />
    </View>
  );
}
