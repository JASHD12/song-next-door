/** Reads a small body, or says why not. Never trusts a missing or oversized length. */
export async function readBody(request: Request, max: number): Promise<ArrayBuffer | 411 | 413> {
  const length = request.headers.get("content-length");
  if (!length) return 411;
  if (Number(length) > max) return 413;
  const body = await request.arrayBuffer();
  return body.byteLength > max ? 413 : body;
}
