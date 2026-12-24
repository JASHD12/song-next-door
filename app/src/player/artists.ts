// Placeholder until the real part arrives. Its owner replaces the whole file.
import type { Artists, ArtistSong, Disk, Kept, Key } from "../contracts.ts";

export interface ArtistsNeeds { /** Where the songs are, "" for nowhere: then there are none */ address: string; disk: Disk; fetch: typeof fetch }

export class PhoneArtists implements Artists {
  readonly songs: ArtistSong[] = [];
  constructor(readonly needs: ArtistsNeeds) {}
  async open(): Promise<void> {}
  find(_text: string): ArtistSong[] { return []; }
  of(_key: Key): ArtistSong | undefined { return undefined; }
  kept(song: ArtistSong): Kept { return { key: `o:${song.id}`, title: song.title, singers: song.artists, film: "", year: song.year, language: song.language }; }
  cover(_song: ArtistSong): string { return ""; }
  sound(_song: ArtistSong, _small: boolean): string { return ""; }
  watch(_tell: () => void): () => void { return () => {}; }
}
