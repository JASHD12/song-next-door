// A pretend catalogue for test builds and for tests: songs that we made ourselves. The shape is that of section 9.1 of HANDOVER-APP.md.
// Six songs share three sounds, so that there is a queue to sort. app/assets/test-sounds/make.sh makes the files again.
// Only artists.ts brings this in, and only in a test build: a normal build has neither the songs nor their files.
import { Image } from "react-native";
import type { ArtistSong } from "../contracts.ts";

const FILES: Record<string, number> = {
  "rising.m4a": require("../../assets/test-sounds/rising.m4a") as number,
  "falling.m4a": require("../../assets/test-sounds/falling.m4a") as number,
  "two.m4a": require("../../assets/test-sounds/two.m4a") as number,
  "house.jpg": require("../../assets/test-sounds/house.jpg") as number,
};

/** The address of a file that lies inside the app. "" if there is none */
export const fileInside = (name: string): string => (FILES[name] ? (Image.resolveAssetSource(FILES[name])?.uri ?? "") : "");

const song = (id: string, title: string, artists: string[], language: string, sound: string, seconds: number, more: Partial<ArtistSong> = {}): ArtistSong =>
  ({ id, title, artists, language, year: 2026, seconds, explicit: false, high: `${sound}.m4a`, low: `${sound}.m4a`, cover: "", proof: "P0000", ...more }); // P0000: nobody else has a right in it

export const CATALOGUE = {
  format: 1,
  made: "2026-12-24",
  songs: [
    song("test000001", "Rising Notes", ["Meera Test"], "hi", "rising", 8),
    song("test000002", "Falling Notes", ["Meera Test"], "hi", "falling", 10, { cover: "house.jpg" }),
    song("test000003", "Two Notes", ["Kabir Test", "Meera Test"], "ta", "two", 12),
    song("test000004", "The Same Eight Notes, but Slowly and All the Way Down Again", ["Kabir Test"], "pa", "falling", 10, { year: 0 }),
    song("test000005", "Up", ["Kabir Test"], "bn", "rising", 8, { explicit: true }),
    song("test000006", "Up and Down", ["Farida Test"], "", "two", 12, { cover: "house.jpg" }),
  ],
};
