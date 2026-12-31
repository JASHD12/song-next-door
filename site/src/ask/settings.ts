// The switches of "Ask for a song". Apart from settings.ts, because our server reads them too, and that file only runs in a page.
// For tries, a variable of the server takes the place of a line: npx wrangler dev --var ASK:on --var ASK_MODEL:glm. docs/AI.md, section 5

/** "on" or "off". Off: no button, no files, and the server says "not found" as for any unknown address: that is the way back. Only the owner puts it online */
export const ASK: string = "on";
/** "one": the same model plans and answers. "several": orchestrator, searcher, checker and host, each with a prompt of its own. The contest found no difference in the songs. Of the two, only "several" keeps the wish away from whoever writes the sentence */
export const ASK_AGENTS: string = "several";
/** qwen, gemma, gptoss or glm: worker/src/ask/models.ts. The contest chose gemma, docs/AI.md, section 9 */
export const ASK_MODEL: string = "gemma";
/**
 * The second look for people in danger, beside the rule in danger.ts: a yes or no of a model, for each wish that the rule lets through. worker/src/ask/care.ts.
 * Model and wording: gemma-a, gemma-b, qwen-a or qwen-b. "off": only the rule looks
 */
export const ASK_CARE: string = "gemma-a";
/** Which searches join: words, meaning, played, and graph: the music graph for composers and voices. The contest ran without "graph" */
export const ASK_SEARCH: string = "words,meaning,played,graph";
/** "on": the model may also fill in steps for the music graph, for wishes that the form cannot hold. That is another prompt than the one that was measured, and no real model has been asked with it. So "off" */
export const ASK_STEPS: string = "off";
/** "on" or "off": a wish may also be spoken (ask/mic.tsx, worker/src/ask/speech.ts). Counts only while ASK is on. Off: no button, no header, and the server does not know the address */
export const ASK_MIC: string = "off";
/** The model that turns speech into words, as people read it: the notice and Privacy */
export const SPEECH_NAME = "Whisper large v3 turbo";
/** What people read about the model: the notice on the page, and Privacy. Beside it a small one turns the words into numbers: MEANING in worker/src/ask/packed.ts */
export const MODEL_NAMES: Record<string, string> = { qwen: "Qwen3 30B", gemma: "Gemma 4 26B", gptoss: "GPT-OSS 20B", glm: "GLM 4.7 Flash" };
/** So many wishes a day the page speaks of, for all visitors together. Counted with the dearest ones, for moods: up to 30 units each in every try so far, and up to 4 for the question of ASK_CARE (our estimate), of 9,000. Wishes for a singer or a film take about half of that. A test compares it */
export const WISHES_A_DAY = 250;
