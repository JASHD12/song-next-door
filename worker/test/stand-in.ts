// Stands in for Cloudflare's models: no test asks a real one. It knows by its prompt which agent it is, answers in the form of the real
// ones, and can fail in every way that they can. Its plans are written by hand, so they say nothing about how well a real model reads.

export type Agent = "plan" | "care" | "choose" | "host" | "embed" | "hear";
export interface Asked { agent: Agent; model: string; system: string; /** the second message, read */ data: Record<string, unknown>; /** and as it was sent */ raw: string; input: Record<string, unknown> }
type Say = (asked: Asked) => unknown;
export interface Behaviour {
  /** What the orchestrator understands */
  plan?: Say; choose?: Say; host?: Say;
  /** Does somebody need help? No, unless a test says otherwise */
  care?: Say;
  /** What was said, for any sound */
  hear?: Say;
  /** Milliseconds before an answer, for one agent or all */
  wait?: (agent: Agent, times: number) => number;
  /** An error with one of Cloudflare's numbers */
  fails?: (agent: Agent, times: number) => string | undefined;
  /** It does not stop when it is told to */
  deaf?: boolean;
  /** Tokens; false: it does not say */
  usage?: { prompt_tokens: number; completion_tokens: number } | false;
}

const HOST: Record<string, string> = { en: "Here are songs that suit what you asked for.", hi: "लीजिए, आपकी पसंद के कुछ गाने।", hinglish: "Lijiye, aapki pasand ke kuch gaane." };
const agentOf = (system: string): Agent => (system.startsWith("You read") ? "plan" : system.startsWith("You choose") ? "choose" : /^(You protect|Text from a music site)/.test(system) ? "care" : "host");

export function standIn(b: Behaviour = {}): Ai & { asked: Asked[] } {
  const asked: Asked[] = [];
  const answer: Record<Exclude<Agent, "embed" | "hear">, Say> = {
    plan: b.plan ?? (() => ({ kind: "songs", speech: "en", languages: ["ta"] })),
    care: b.care ?? (() => ({ help: false })),
    choose: b.choose ?? (({ data, system }) => ({ songs: (data["songs"] as [number, string][]).slice(0, 8).map(([n]) => n), ...(system.includes('"say"') ? { say: HOST[data["speech"] as string] } : {}) })),
    host: b.host ?? (({ data }) => ({ say: HOST[data["speech"] as string] })),
  };
  const run = async (model: string, input: Record<string, unknown>, options?: { signal?: AbortSignal }) => {
    const hears = "audio" in input, text = !("messages" in input), [system, user] = text ? [] : (input["messages"] as { content: string }[]);
    const raw = user?.content ?? "", agent = hears ? "hear" : text ? "embed" : agentOf(system?.content ?? "");
    const one: Asked = { agent, model, input, system: system?.content ?? "", raw, data: text ? {} : JSON.parse(raw.replace(/ \/no_think$/, "")) as Record<string, unknown> };
    asked.push(one);
    const times = asked.filter((a) => a.agent === agent).length, wait = b.wait?.(agent, times) ?? 0;
    if (wait) {
      await new Promise<void>((done, no) => {
        const timer = setTimeout(done, wait);
        if (!b.deaf) options?.signal?.addEventListener("abort", () => { clearTimeout(timer); no(new DOMException("3008: aborted", "AbortError")); });
      });
    }
    const error = b.fails?.(agent, times);
    if (error) throw new Error(error);
    if (agent === "hear") return b.hear ? b.hear(one) : { text: " Arijit Singh ke romantic gaane.", transcription_info: { language: "hi", duration: 3 }, word_count: 5, segments: [], vtt: "" };
    // As Cloudflare's page about this model has it. Its older models take `text` and give bare lists: with that form every wish of the first real try went without its numbers
    if (agent === "embed") {
      if (!Array.isArray(input["input"])) throw new Error("5006: Error: oneOf at '/' not met, 0 matches: required properties at '/' are 'input'");
      return { object: "list", data: [{ object: "embedding", index: 0, embedding: Array.from({ length: 768 }, (_, i) => Math.sin(i + String(input["input"]).length)) }] };
    }
    const said = answer[agent](one), content = typeof said === "string" ? said : JSON.stringify(said);
    const usage = b.usage === false ? {} : { usage: b.usage ?? { prompt_tokens: Math.ceil((one.system.length + raw.length) / 4), completion_tokens: Math.ceil(content.length / 4) } };
    return { choices: [{ index: 0, message: { role: "assistant", content }, finish_reason: "stop" }], ...usage };
  };
  return { run, asked } as unknown as Ai & { asked: Asked[] };
}
