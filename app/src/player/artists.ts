// All artist songs: the catalogue of section 9.1 of HANDOVER-APP.md. Read once per start, checked, and kept in the cache folder.
// A song with anything wrong in its entry is dropped: without a proof in order, nobody may hear it.
import { QUIET } from "../apple/tools.ts";
import type { Artists, ArtistSong, Disk, Kept, Key } from "../contracts.ts";
import { PLAYER } from "../settings.ts";
import { fold } from "../shared.ts";

/** Stands in for the web in a test build: a catalogue of our own songs, and the addresses of their files inside the app */
export interface Pretend { CATALOGUE: unknown; fileInside: (name: string) => string }

export interface ArtistsNeeds {
  /** Where the catalogue and all files are: SONGS of settings.ts. "": nowhere, or the player is switched off. Then there are no artist songs */
  address: string;
  disk: Disk;
  fetch: typeof fetch;
  /** Only tests hand it in. A test build finds it by itself */
  pretend?: Pretend | undefined;
}

// Spelled out here, not taken from settings.ts: only so does a normal build leave the pretend catalogue and its sounds out.
const inside = process.env.EXPO_PUBLIC_TEST === "1" ? (require("../test/catalogue.ts") as Pretend) : undefined;

const FILE = "catalog.json";
/** Letters of a catalogue. A longer answer is not ours */
const MOST = 5_000_000;
/** Songs that `find` gives at most */
const FOUND = 10;
/** The language codes of songs.json, "" for others. A test compares them. LANGUAGES of data.ts only has those with many songs */
export const CODES = ["hi", "ta", "pa", "te", "ml", "ur", "bn", "kn", "hr", "mr", "en", "bh", "gu", "cl", "as", "ra", "wo", "or", ""];

const isText = (value: unknown): value is string => typeof value === "string" && value.trim() !== "" && value.length <= 300;
const isNumber = (value: unknown, from: number, to: number): value is number => typeof value === "number" && value >= from && value <= to;
/** A plain file name. An address of another site, or a way into another folder, is none */
const isSound = (value: unknown): value is string => typeof value === "string" && /^[\w-]{1,100}\.m4a$/.test(value);
const isCover = (value: unknown): value is string => typeof value === "string" && /^([\w-]{1,100}\.jpg)?$/.test(value);

/** A copy with nothing in it but what we know. null: something is missing or wrong */
function checked(entry: unknown): ArtistSong | null {
  const { id, title, artists, language, year, seconds, explicit, high, low, cover, proof } = Object(entry) as Record<string, unknown>;
  const right =
    typeof id === "string" && /^[a-z\d]{10}$/.test(id) &&
    isText(title) && Array.isArray(artists) && artists.length > 0 && artists.every(isText) &&
    typeof language === "string" && CODES.includes(language) &&
    Number.isInteger(year) && (year === 0 || isNumber(year, 1900, 2100)) &&
    isNumber(seconds, 1, 14_400) && typeof explicit === "boolean" &&
    isSound(high) && isSound(low) && isCover(cover) &&
    typeof proof === "string" && /^P\d{4,}$/.test(proof);
  return right ? { id, title, artists: [...artists], language, year: Number(year), seconds, explicit, high, low, cover, proof } : null;
}

/** The songs of a catalogue whose entries are in order, each id once. null: this is no catalogue */
export function readCatalogue(text: string): ArtistSong[] | null {
  if (text.length > MOST) return null;
  try {
    const { format, songs } = Object(JSON.parse(text)) as { format: unknown; songs: unknown };
    if (format !== 1 || !Array.isArray(songs)) return null;
    const byId = new Map<string, ArtistSong>();
    for (const song of songs.map(checked)) if (song && !byId.has(song.id)) byId.set(song.id, song);
    return [...byId.values()];
  } catch {
    return null;
  }
}

const words = (text: string) => text.split(/\s+/).filter(Boolean);
/** Does the name, or a word in it, begin with these letters? */
const begins = (name: string, letters: string) => letters.length > 1 && words(name).some((_, i, all) => fold(all.slice(i).join(" ")).startsWith(letters));

export class PhoneArtists implements Artists {
  songs: ArtistSong[] = [];
  read = false;
  private byKey = new Map<string, ArtistSong>();
  private opened = false;
  private readonly watchers = new Set<() => void>();
  private readonly pretend: Pretend | undefined;

  constructor(private readonly needs: ArtistsNeeds) {
    this.pretend = needs.pretend ?? (PLAYER && !needs.address ? inside : undefined);
  }

  /** Ready as soon as the phone's own copy is read. The web is asked in the background, once per start. Never fails */
  async open(): Promise<void> {
    if (this.opened) return;
    this.opened = true;
    if (this.pretend) this.take(readCatalogue(JSON.stringify(this.pretend.CATALOGUE)) ?? []);
    else if (this.needs.address) {
      const kept = await this.needs.disk.read(FILE).catch(() => null);
      const songs = kept === null ? null : readCatalogue(kept);
      if (songs) this.take(songs);
      void this.renew(songs && kept);
    }
  }

  /** Without a good answer, the last one stays */
  private async renew(kept: string | null): Promise<void> {
    const { disk, fetch } = this.needs;
    try {
      // Without cookies, and past the phone's own store of answers: a song that was taken back must not stay for a day more
      const reply = await fetch(this.file(FILE), QUIET);
      const text = reply.ok ? await reply.text() : "";
      const songs = readCatalogue(text);
      if (!songs || text === kept) return;
      this.take(songs);
      // Under another name first: a file that is only half written must never stand in the catalogue's place
      await disk.write(`${FILE}.new`, text);
      await disk.move(`${FILE}.new`, FILE);
    } catch { /* no connection, or no room on the phone */ }
  }

  private take(songs: ArtistSong[]): void {
    this.songs = songs;
    this.read = true;
    this.byKey = new Map(songs.map((song) => [`o:${song.id}`, song]));
    for (const tell of [...this.watchers]) tell();
  }

  /** Songs whose title or artist, or a word of it, begins with the text, or the title with its first words and the artist with the others. Titles first */
  find(text: string): ArtistSong[] {
    const typed = words(text);
    const whole = fold(text);
    const parts = typed.slice(1).map((_, i) => [fold(typed.slice(0, i + 1).join(" ")), fold(typed.slice(i + 1).join(" "))] as const);
    const by = (song: ArtistSong, letters: string) => song.artists.some((artist) => begins(artist, letters));
    const titles = this.songs.filter((song) => begins(song.title, whole));
    const others = this.songs.filter((song) => !titles.includes(song) && (by(song, whole) || parts.some(([title, artist]) => begins(song.title, title) && by(song, artist))));
    return [...titles, ...others].slice(0, FOUND);
  }

  of(key: Key): ArtistSong | undefined { return this.byKey.get(key); }
  kept(song: ArtistSong): Kept { return { key: `o:${song.id}`, title: song.title, singers: song.artists, film: "", year: song.year, language: song.language }; }
  cover(song: ArtistSong): string { return song.cover && this.file(song.cover); }
  sound(song: ArtistSong, small: boolean): string { return this.file(small ? song.low : song.high); }

  watch(tell: () => void): () => void {
    const mine = () => tell(); // the same function may watch twice
    this.watchers.add(mine);
    return () => { this.watchers.delete(mine); };
  }

  /** Always a file of our own address: `checked` lets nothing but plain names through */
  private file(name: string): string { return this.pretend ? this.pretend.fileInside(name) : `${this.needs.address.replace(/\/+$/, "")}/${name}`; }
}
