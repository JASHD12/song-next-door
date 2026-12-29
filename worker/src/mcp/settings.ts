// Two doors for other programs, both read only. Off: no files, no address, and /mcp answers like any address that does not exist.
// Only the owner switches them on (docs/OWNER.md), after the assistant. They need the table of 0006_programs.sql. For tries: VITE_MCP=on npm run build, then npx wrangler dev --local --var MCP:on --var A2A:on

/** "on" or "off". POST /mcp: AI programs may search our songs, ask for next songs and for a way between two songs. docs/AI.md, section 10 */
export const MCP: string = "off";
/** "on" or "off". /.well-known/agent-card.json and POST /a2a: the same for other agents */
export const A2A: string = "off";
