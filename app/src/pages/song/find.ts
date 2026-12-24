// Finds the song of the page: in our list, and if it is not there, in the listener's library. Section 7.1 of HANDOVER-APP.md.
import { useEffect, useMemo, useRef, useState } from "react";
import { useApp, useWatch } from "../../app-context.tsx";
import type { Kept, Key } from "../../contracts.ts";

export interface Here {
  /** undefined: not in our list, or not yet */
  row: number | undefined;
  /** What we know of the song. null: nobody knows it. undefined: the library has not answered yet */
  song: Kept | null | undefined;
  /** Without a row: it may still come, because the songs are opening, or because it is a chart song */
  late: boolean;
}

/** chart: the language whose chart may have it, "" for none */
export function useSong(key: Key, chart = ""): Here {
  const { songs, store } = useApp();
  useWatch(songs);
  const { lib } = songs;
  const row = songs.rowOf(key);
  const listed = useMemo(() => (row === undefined ? null : songs.kept(row)), [lib, row]);
  const [kept, setKept] = useState<Kept | null>();
  const [late, setLate] = useState(true);
  /** A newer list may come without this song while its page is open. Then the page goes on with what it has shown */
  const last = useRef<Kept | null>(null);
  useEffect(() => { if (listed) last.current = listed; }, [listed]);

  useEffect(() => {
    if (row !== undefined) return;
    let open = true;
    setLate(true);
    void store.find(key).catch(() => null).then((found) => { if (open) setKept(found); });
    // As long as the songs are opening, nobody can say that one is missing. If it comes, `songs` tells
    if (lib) void songs.wait(Number(key.slice(2)), chart ? [chart] : []).catch(() => undefined).then((found) => { if (open && found === undefined) setLate(false); });
    return () => { open = false; };
  }, [lib === null, row === undefined]);

  return { row, song: listed ?? kept ?? last.current ?? kept, late };
}
