export const json = (body: unknown, status = 200, headers: Record<string, string> = { "cache-control": "no-store" }) =>
  Response.json(body, { status, headers });

export const empty = () => new Response(null, { status: 204, headers: { "cache-control": "no-store" } });
