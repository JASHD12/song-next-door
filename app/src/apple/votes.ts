// Likes, skips, clips and opened songs, from the cards of a song page to our own server. Section 7.5 of HANDOVER-APP.md, section 8.1 of HANDOVER.md.
import type { Songs, Store, Visit, Vote, Votes } from "../contracts.ts";
import { call } from "./tools.ts";

export interface VotesNeeds { store: Store; songs: Songs; visit: Visit; /** "" for none: then nothing is sent */ site: string; fetch: typeof fetch }

export class PhoneVotes implements Votes {
  constructor(private readonly needs: VotesNeeds) {}

  send({ kind, from, to, card, src, real }: Vote): void {
    const { store, songs, visit, site, fetch } = this.needs;
    // Only a clear yes counts. Cards from a stand-in list say nothing about our picks
    if (store.setting("send") !== "yes" || !real || !site || !songs.lib) return;
    const all = songs.lib.shop.songs;
    const [one, other] = [all[from]?.id, all[to]?.id];
    if (!one || !other) return;
    // Word for word what the website sends
    const body = JSON.stringify({ sid: visit.sid, kind, from: one, to: other, card, src, version: songs.version });
    call(fetch, `${site}/api/event`, { method: "POST", headers: { "content-type": "application/json" }, body }).catch(() => { /* the app works without it */ });
  }
}
