// The songs that were lately on Apple's India chart, as a list, and the ways to it. Nothing of Apple's is here but the name of the chart.
import { useCallback, useMemo, useRef, useSyncExternalStore } from "react";
import { View } from "react-native";
import { useApp, useWatch } from "../app-context.tsx";
import { openList } from "../go.ts";
import { Button } from "../parts/button.tsx";
import { PAD } from "../parts/theme.ts";
import { chartRows } from "../shared.ts";
import { lastChart } from "../songs/songs.ts";
import { FIND, WORDS } from "../texts.ts";

/** at: when our server gave this answer, 0 for none */
export interface OnChart { rows: number[]; at: number }
const NONE: OnChart = { rows: [], at: 0 };

/**
 * The songs of the chart, the latest first, and also those that our list had before. They come late, and in pieces: whatever stands in
 * the list already keeps its place then, and the new ones follow below. wanted: false on a page that shows another list.
 */
export function useChart(wanted = true): OnChart {
  const { songs, store } = useApp();
  useWatch(songs);
  const text = useSyncExternalStore(useCallback((tell) => store.watch(tell), [store]), () => (wanted ? store.setting("chart") : undefined));
  const last = useMemo(() => lastChart(text, Date.now()), [text]);
  const { lib } = songs;
  const count = lib?.shop.songs.length ?? 0;
  /** Apple's numbers of the songs in the list. Rows change with a newer song list */
  const there = useRef<number[]>([]);
  return useMemo(() => {
    if (!lib || !last) return NONE;
    const rows = [...new Set([...there.current.flatMap((id) => lib.shop.rowOf.get(id) ?? []), ...chartRows(lib, last.songs)])];
    there.current = rows.map((row) => lib.shop.song(row).id);
    return { rows, at: last.at };
  }, [lib, count, last]);
}

const toChart = () => openList({ chart: true });

/** Beside "Lately on Apple's India chart" on Home, where only the songs that were new to us stand */
export const AllOfChart = () => <Button kind="quiet" label={WORDS.all} says={FIND.allOnChart} onPress={toChart} />;

/** In Search, at the very end, so that it moves nothing when it comes. Nothing while we have no such songs */
export function ChartLine() {
  const { rows } = useChart();
  if (!rows.length) return null;
  return <View style={{ padding: PAD, alignItems: "flex-start" }}><Button label={FIND.chart} icon="go" onPress={toChart} /></View>;
}

/** What stands under the title of the list: how old it is, if it is not from today */
export function chartNote(at: number, about: string | undefined): string | undefined {
  return Date.now() - at < 24 * 3_600_000 ? about : FIND.chartOf(new Date(at).toLocaleDateString("en-IN", { day: "numeric", month: "long" }));
}
