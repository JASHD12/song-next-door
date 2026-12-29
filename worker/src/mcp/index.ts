// POST /mcp: the Model Context Protocol, read only. docs/AI.md, section 10.
// Our own few lines instead of the official library, because of this protocol we need three methods and no stream, session or login, and because
// a library would have to fit into the 10 ms of the free plan too. Read in December 2026: https://modelcontextprotocol.io/specification/2026-07-28
import type { Env } from "../env.ts";
import { broke, type Call, isObject, knock, refuse, reply } from "./door.ts";
import { MCP } from "./settings.ts";
import { Songs, Wrong } from "./songs.ts";
import { INSTRUCTIONS, TOOLS, use, VERSION } from "./tools.ts";

export const mcpIsOn = (env: Env): boolean => (env.MCP ?? MCP) === "on";

/** Every call names the protocol's version. Older programs say it once, with "initialize", and later in a header */
export const NOW = "2026-07-28";
const OLDER = ["2025-11-25", "2025-06-18"];
const META = "io.modelcontextprotocol/";
const SERVER = { name: "song-next-door", title: "Song Next Door", version: VERSION };
/** An hour: tools change only with a new build */
const KEEP = { ttlMs: 3_600_000, cacheScope: "public" };

/** The name in a header may be packed as =?base64?…?= */
function unpacked(value: string | null): string | null {
  const [, packed] = /^=\?base64\?(.*)\?=$/.exec(value ?? "") ?? [];
  if (packed === undefined) return value;
  try { return new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(atob(packed), (c) => c.charCodeAt(0))); } catch { return null; }
}

/** The fault in what a call of the current version says about itself, or null */
function fault({ headers }: Request, { id, method, params }: Call): Response | null {
  const meta = isObject(params["_meta"]) ? params["_meta"] : {}, asked = meta[`${META}protocolVersion`], header = headers.get("mcp-protocol-version");
  const mismatch = (what: string) => refuse(400, -32020, `Header mismatch: ${what} is missing or not the same as in the body`, id);
  if (header === null) return mismatch("MCP-Protocol-Version");
  if (asked !== undefined && asked !== header) return mismatch("MCP-Protocol-Version");
  if (header !== NOW) return refuse(400, -32022, "Unsupported protocol version", id, { supported: [NOW, ...OLDER], requested: header.slice(0, 40) });
  if (asked === undefined || !isObject(meta[`${META}clientCapabilities`])) return refuse(400, -32602, `Invalid params: _meta needs ${META}protocolVersion and ${META}clientCapabilities`, id);
  if (headers.get("mcp-method") !== method) return mismatch("Mcp-Method");
  if (method === "tools/call" && unpacked(headers.get("mcp-name")) !== params["name"]) return mismatch("Mcp-Name");
  return null;
}

export async function answerMcp(request: Request, env: Env): Promise<Response> {
  const call = await knock(request, env);
  if (call instanceof Response) return call;
  const { id, method, params } = call, header = request.headers.get("mcp-protocol-version");
  if (id === undefined) return new Response(null, { status: 202, headers: { "cache-control": "no-store" } }); // something told, not asked: there is nothing to do

  const says = isObject(params["_meta"]) && params["_meta"][`${META}protocolVersion`] !== undefined;
  const older = !says && (method === "initialize" || OLDER.includes(header ?? ""));
  const result = (body: object) => reply({ jsonrpc: "2.0", id, result: older ? body : { resultType: "complete", ...body, _meta: { [`${META}serverInfo`]: SERVER } } });
  if (!older) {
    const wrong = fault(request, call);
    if (wrong) return wrong;
    if (method === "server/discover") return result({ supportedVersions: [NOW, ...OLDER], capabilities: { tools: {} }, instructions: INSTRUCTIONS, ...KEEP });
  } else {
    if (method === "initialize") {
      const asked = params["protocolVersion"];
      if (typeof asked !== "string") return refuse(200, -32602, "Invalid params: protocolVersion", id);
      return result({ protocolVersion: OLDER.includes(asked) ? asked : OLDER[0], capabilities: { tools: {} }, serverInfo: SERVER, instructions: INSTRUCTIONS });
    }
    if (method === "ping") return result({});
  }
  if (method === "tools/list") return result({ tools: TOOLS, ...(!older && KEEP) });
  if (method !== "tools/call") return refuse(older ? 200 : 404, -32601, "Method not found", id);

  const said = (text: string, isError: boolean) => ({ content: [{ type: "text", text }], isError });
  try {
    const found = await use(new Songs(env, new URL(request.url).origin), params["name"], params["arguments"]);
    if (!found) return refuse(200, -32602, `Unknown tool. There are: ${TOOLS.map(({ name }) => name).join(", ")}`, id);
    // The text says the same once more, for programs that read only text
    return result({ ...said(JSON.stringify(found), false), structuredContent: found });
  } catch (error) {
    return result(said(error instanceof Wrong ? error.message : broke(error), true));
  }
}
