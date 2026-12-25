// The same for other agents: a card that says what we can do, and one method, SendMessage, that answers at once. docs/AI.md, section 10.
// We keep no tasks, so whatever asks for one gets the answer that the protocol has for it. Read in December 2026, version 1.0.0:
// https://a2a-protocol.org/v1.0.0/specification and https://github.com/a2aproject/A2A/blob/main/specification/a2a.proto
import { LONGEST } from "../../../site/src/address.ts";
import type { Env } from "../env.ts";
import { dayIsFull } from "./day.ts";
import { broke, type Id, isObject, knock, refuse, reply } from "./door.ts";
import { A2A } from "./settings.ts";
import { Songs, type Told, Wrong } from "./songs.ts";
import { ABOUT, type Answer, INSTRUCTIONS, TOOLS, use, VERSION } from "./tools.ts";

export const a2aIsOn = (env: Env): boolean => (env.A2A ?? A2A) === "on";

const PROTOCOL = "1.0";
const TEXT = "text/plain", JSON_TYPE = "application/json";

const card = (origin: string) => ({
  name: "Song Next Door",
  description: `${ABOUT} Send a title, a singer or a film as text, and you get the next songs. No language model answers here, so whole sentences do not help.`,
  supportedInterfaces: [{ url: `${origin}/a2a`, protocolBinding: "JSONRPC", protocolVersion: PROTOCOL }],
  provider: { organization: "Song Next Door", url: origin },
  version: VERSION,
  documentationUrl: `${origin}/about`,
  capabilities: { streaming: false, pushNotifications: false, extendedAgentCard: false },
  defaultInputModes: [TEXT, JSON_TYPE],
  defaultOutputModes: [TEXT, JSON_TYPE],
  skills: [
    { id: "next-songs", name: "Next songs", description: "Send a title, a singer or a film as text. The best match comes back with songs that fit after it, each with its reason.", tags: ["music", "songs", "recommendations", "india"], examples: ["Kesariya", "Tum Hi Ho Arijit Singh"], inputModes: [TEXT] },
    // The parameters stand here once more, because an agent does not see the tools of /mcp
    ...TOOLS.map(({ name, title, description, inputSchema }) => ({ id: name, name: title, description: `${description} Arguments: ${JSON.stringify(inputSchema.properties)}`, tags: ["music", "songs"], examples: [JSON.stringify({ tool: name, arguments: EXAMPLES[name] })], inputModes: [JSON_TYPE] })),
  ],
});
const EXAMPLES: Record<string, object> = { search_songs: { text: "Kesariya" }, next_songs: { song: 1635014240, most: 3 }, way_between: { from: 1635014240, to: 1338741073 } };

/** GET /.well-known/agent-card.json */
export async function agentCard(request: Request, env: Env): Promise<Response> {
  if (request.method !== "GET" && request.method !== "HEAD") return refuse(405, -32600, "Only GET", undefined, undefined, { allow: "GET, HEAD" });
  const full = await dayIsFull(env);
  if (full) return full;
  const headers = { "cache-control": "public, max-age=3600", etag: `"${VERSION}"` };
  if (request.headers.get("if-none-match") === headers.etag) return new Response(null, { status: 304, headers });
  const { status, headers: all, body } = reply(card(new URL(request.url).origin), 200, headers);
  return new Response(request.method === "HEAD" ? null : body, { status, headers: all });
}

/** An error that only this protocol has */
const own = (id: Id, code: number, reason: string, message: string, metadata: Record<string, string> = {}) =>
  refuse(200, code, message, id, [{ "@type": "type.googleapis.com/google.rpc.ErrorInfo", reason, domain: "a2a-protocol.org", metadata }]);
const invalid = (id: Id, field: string, description: string) =>
  refuse(200, -32602, "Invalid parameters", id, [{ "@type": "type.googleapis.com/google.rpc.BadRequest", fieldViolations: [{ field, description }] }]);

const names = ({ title, singers }: Told) => (singers ? `${title}, ${singers}` : title);
const lines = (songs: Told[]) => songs.map((s, i) => `${i + 1}. ${names(s)}${s.reason ? `. ${s.reason}` : ""}`).join("\n");
function inWords(found: Answer): string {
  if ("way" in found) return found.way.length ? lines(found.way) : "We know no way between these two songs.";
  if (found.after) return `After ${names(found.after)}:\n${lines(found.songs)}`;
  return found.songs.length ? lines(found.songs) : "We found no such song.";
}

const text = (x: unknown): x is string => typeof x === "string" && x !== "";

export async function answerA2a(request: Request, env: Env): Promise<Response> {
  const call = await knock(request, env);
  if (call instanceof Response) return call;
  const { id, method, params } = call;
  if (id === undefined) return refuse(400, -32600, "A call needs an id");
  // Without a version it is 0.3, says the protocol. Of a version only the first two numbers count
  const asked = request.headers.get("a2a-version") || new URL(request.url).searchParams.get("A2A-Version") || "0.3";
  if (asked.split(".", 2).join(".") !== PROTOCOL) return own(id, -32009, "VERSION_NOT_SUPPORTED", `This agent speaks version ${PROTOCOL}`, { supportedVersions: PROTOCOL });

  const noTask = () => own(id, -32001, "TASK_NOT_FOUND", "Task not found. This agent answers at once and keeps no tasks");
  if (method === "GetTask" || method === "CancelTask") return noTask();
  if (method === "ListTasks") return reply({ jsonrpc: "2.0", id, result: { tasks: [], nextPageToken: "", pageSize: 50, totalSize: 0 } });
  if (/^(Create|Get|List|Delete)TaskPushNotificationConfigs?$/.test(method)) return own(id, -32003, "PUSH_NOTIFICATION_NOT_SUPPORTED", "No push notifications");
  if (["SendStreamingMessage", "SubscribeToTask", "GetExtendedAgentCard"].includes(method)) return own(id, -32004, "UNSUPPORTED_OPERATION", "Not supported. Use SendMessage");
  if (method !== "SendMessage") return refuse(200, -32601, "Method not found", id);

  const { message, configuration } = params;
  if (!isObject(message) || !text(message["messageId"])) return invalid(id, "message.messageId", "A message needs an id");
  if (message["role"] !== "ROLE_USER") return invalid(id, "message.role", "Must be ROLE_USER");
  const { parts, taskId, contextId } = message;
  if (!Array.isArray(parts) || !parts.length || !parts.every(isObject)) return invalid(id, "message.parts", "At least one part is required");
  if (text(taskId)) return noTask();
  if (contextId !== undefined && contextId !== "" && (typeof contextId !== "string" || contextId.length > 200)) return invalid(id, "message.contextId", "At most 200 letters");
  const wanted = isObject(configuration) && Array.isArray(configuration["acceptedOutputModes"]) ? configuration["acceptedOutputModes"] : [];
  const may = (type: string) => !wanted.length || wanted.includes(type);
  const typed = parts.find((p) => typeof p["text"] === "string")?.["text"] as string | undefined, sent = parts.find((p) => p["data"] !== undefined)?.["data"];
  if ((sent === undefined && typed === undefined) || (!may(TEXT) && !may(JSON_TYPE))) return own(id, -32005, "CONTENT_TYPE_NOT_SUPPORTED", `Only ${TEXT} and ${JSON_TYPE}`);

  try {
    const songs = new Songs(env, new URL(request.url).origin);
    let found: Answer | null;
    if (sent !== undefined) {
      found = isObject(sent) ? await use(songs, sent["tool"], sent["arguments"]) : null;
      if (!found) return invalid(id, "message.parts", `data must be {"tool": …, "arguments": {…}} with one of these tools: ${TOOLS.map(({ name }) => name).join(", ")}`);
    } else {
      if (typed!.trim().length < 2 || typed!.length > LONGEST) return invalid(id, "message.parts", `Send 2 to ${LONGEST} letters: a title, a singer or a film`);
      found = await songs.find(typed!, 1);
      const [first] = found.songs;
      if (first) found = await songs.next(first.song, 5);
    }
    const out = [...(may(TEXT) ? [{ text: inWords(found), mediaType: TEXT }] : []), ...(may(JSON_TYPE) ? [{ data: found, mediaType: JSON_TYPE, metadata: { about: INSTRUCTIONS } }] : [])];
    return reply({ jsonrpc: "2.0", id, result: { message: { messageId: crypto.randomUUID(), ...(text(contextId) && { contextId }), role: "ROLE_AGENT", parts: out } } });
  } catch (error) {
    return error instanceof Wrong ? invalid(id, "message.parts", error.message) : refuse(200, -32603, broke(error), id);
  }
}
