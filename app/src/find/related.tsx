// "Singers next door", at the end of the list of a singer, and in the same way films. Which ones belong together, and why, says the website's related.ts.
import { useEffect, useState } from "react";
import { View } from "react-native";
import { useApp } from "../app-context.tsx";
import { openList } from "../go.ts";
import { wallsOf } from "../parts/paint.ts";
import { PAD } from "../parts/theme.ts";
import { Heading } from "../parts/words.tsx";
import { COLOURS, type Library, type Neighbour, related, seedsOf, type Whose } from "../shared.ts";
import { FIND, WORDS } from "../texts.ts";
import { Doors, type Place } from "./doors.tsx";

/**
 * singer, or film with one of its songs: whose list this is. near: the listener comes to the end of the list. Before that nothing is
 * loaded or worked out. Without a connection the clues of the songs count, after five seconds: see Songs.next. Nothing if there are none.
 */
export function Related({ singer, film, of, near }: { singer: string; film: string; of: number; near: boolean }) {
  const { songs } = useApp();
  const { lib } = songs;
  const [found, setFound] = useState<Place[] | null>(null);
  useEffect(() => {
    if (!near || !lib) return undefined;
    const what: Whose = singer ? { singer } : { film, of };
    let gone = false;
    void songs.next(seedsOf(lib, what)).then(() => {
      if (!gone) setFound(related(lib, what).map((other, i) => placeFor(other, i, lib, !!singer)));
    });
    return () => { gone = true; };
  }, [near, lib, songs, singer, film, of]);

  if (!near || !lib || found?.length === 0) return null;
  return (
    <View style={{ paddingTop: 2 * PAD }}>
      <Heading level={2} style={{ paddingHorizontal: PAD, paddingBottom: 8 }}>{titleFor(lib, singer ? { singer } : { film, of })}</Heading>
      <Doors places={found} />
    </View>
  );
}

function titleFor(lib: Library, what: Whose): string {
  if ("singer" in what) return FIND.singers;
  const row = lib.shop.rowOf.get(what.of);
  return row !== undefined && lib.file.films[lib.shop.song(row).film]?.[1] === 1 ? FIND.films : FIND.albums;
}

/** A film has the colour of its songs. A singer has none of their own, so these stand in the colours of the street */
function placeFor({ name, of, songs, because }: Neighbour, i: number, lib: Library, singer: boolean): Place {
  const facts = [because, WORDS.songs(songs)].filter(Boolean);
  const wall = singer ? i % COLOURS : (wallsOf([`a:${of}`], lib)[0] ?? 0);
  const art = singer ? { title: name, form: "round" as const } : { title: name, id: of, year: Number(lib.shop.song(lib.shop.rowOf.get(of) ?? 0).year) || 0 };
  return { title: name, facts, wall, art, says: [name, ...facts].join(", "), open: () => openList(singer ? { singer: name } : { film: name, of }) };
}
