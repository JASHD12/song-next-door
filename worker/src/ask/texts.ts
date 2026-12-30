// The texts of the songs, out of the files of the site. Their form: packed.ts
import type { Env } from "../env.ts";
import { Texts } from "./packed.ts";

let kept: { version: string; texts: Texts } | null = null;

/** The texts of one version, or null if the site does not have it. The newest stays in the server's memory */
export async function textsOf(env: Env, origin: string, version: string): Promise<Texts | null> {
  if (kept?.version === version) return kept.texts;
  const reply = await env.ASSETS.fetch(`${origin}/data/${version}/ask/texts.bin`);
  if (!reply.ok) return null;
  const texts = new Texts(await reply.arrayBuffer());
  kept = { version, texts };
  return texts;
}
let there = "";
/** Does the site have this version? Asked once for each server and version, and without loading the file */
export async function hasVersion(env: Env, origin: string, version: string): Promise<boolean> {
  if (kept?.version === version || there === version) return true;
  const { ok } = await env.ASSETS.fetch(`${origin}/data/${version}/ask/texts.bin`, { method: "HEAD" });
  if (ok) there = version;
  return ok;
}
/** For tests */
export const forget = (): void => { kept = null; there = ""; };
