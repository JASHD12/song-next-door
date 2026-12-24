// Makes the real parts of the app and hands them to each other. Tests take src/test/pretend.tsx instead.
import { randomUUID } from "expo-crypto";
import { PhoneClips } from "./apple/clips.ts";
import { PhoneSwitches } from "./apple/switches.ts";
import { PhoneVotes } from "./apple/votes.ts";
import type { App } from "./contracts.ts";
import { PhoneArtists } from "./player/artists.ts";
import { PhonePlayer } from "./player/player.ts";
import { PLAYER, SITE, SONGS } from "./settings.ts";
import { shareSong } from "./share.ts";
import { PhoneDisk } from "./songs/disk.ts";
import { PhoneSongs } from "./songs/songs.ts";
import { tidy } from "./store/file.ts";
import { openStore } from "./store/store.ts";
import { PhoneVisit } from "./visit.ts";

export async function makeApp(): Promise<App> {
  const now = Date.now;
  /** Lets the app answer taps while something long goes on */
  const rest = () => new Promise<void>((done) => setTimeout(done, 0));
  const disk = new PhoneDisk();
  const store = await openStore();
  tidy(); // Android's share window leaves the saved library behind
  const songs = new PhoneSongs({ store, disk, site: SITE, fetch, now, rest });
  const visit = new PhoneVisit({ songs, store, now, random: Math.random, uuid: randomUUID });
  const switches = new PhoneSwitches({ site: SITE, fetch, now });
  const clips = new PhoneClips({ switches });
  const votes = new PhoneVotes({ store, songs, visit, site: SITE, fetch });
  const artists = new PhoneArtists({ address: PLAYER ? SONGS : "", disk, fetch });
  const player = new PhonePlayer({ on: PLAYER, store, artists, clips, now });
  return { store, songs, visit, switches, clips, votes, artists, player, site: SITE, share: (song) => shareSong(song, songs, SITE) };
}
