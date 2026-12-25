// The switches of "Ask for a song". Apart from settings.ts, because our server reads them too, and that file only runs in a page.
// For tries, a variable of the server takes the place of a line: npx wrangler dev --var ASK:on --var ASK_MODEL:glm. docs/AI.md, section 5

/** "on" or "off". Off: no button, no files, and the server says "not found" as for any unknown address. Only the owner switches it on */
export const ASK: string = "off";
/** "one": the same model plans and answers. "several": orchestrator, searcher, checker and host, each with a prompt of its own. The contest found no difference in the songs. Of the two, only "several" keeps the wish away from whoever writes the sentence */
export const ASK_AGENTS: string = "several";
/** qwen, gemma, gptoss or glm: worker/src/ask/models.ts. The contest chose gemma, docs/AI.md, section 9 */
export const ASK_MODEL: string = "gemma";
/** Which searches join: words, meaning, played, graph (once the music graph is there) */
export const ASK_SEARCH: string = "words,meaning,played";
