// Placeholder until the real part arrives. Its owner replaces the whole file.
import type { Store } from "../contracts.ts";

export async function openStore(name = "library.db", now: () => number = Date.now): Promise<Store> {
  void name;
  const none = async () => {};
  return {
    watch: () => () => {}, isLiked: () => false, setting: () => undefined, set: none, find: async () => null, like: none, unlike: none, likes: async () => [], skip: none, skips: async () => [],
    heard: none, history: async () => [], clearHistory: none, playlists: async () => [], playlist: async () => null, makePlaylist: async () => now(), renamePlaylist: none, deletePlaylist: none,
    addTo: none, takeOut: none, move: none, save: async () => "", restore: async () => false,
  };
}
