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
/** For tests */
export const forget = (): void => { kept = null; };
